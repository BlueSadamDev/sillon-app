// Le gardien des réponses (CLAUDE.md, « IA locale ») : l'app vérifie tout ce que le modèle écrit avant
// de le montrer. Calculs purs, sans modèle ni interface. Règles chiffrées dans settings.ts (INSIGHTS).
import { TAG_MAX_LENGTH } from '@/notes/settings';

import { INSIGHTS } from './settings';

const UNKNOWN = /je ne sais pas/i;

export type Refusal = 'empty' | 'too-short' | 'too-long' | 'no-source' | 'bad-source' | 'no-tag' | 'no-answer' | 'bad-quote';

export type Checked<T> = { ok: true; value: T } | { ok: false; reason: Refusal };

/** Le modèle dit qu'il ne sait pas : ce n'est pas un échec, c'est la bonne réponse quand rien ne répond. */
export function saysUnknown(text: string): boolean {
  return UNKNOWN.test(text);
}

/** Numéros d'extraits cités entre crochets : « [2] » ou « [1, 3] ». */
export function citedSources(text: string): number[] {
  const found = new Set<number>();
  for (const m of text.matchAll(/\[(\d+(?:\s*[,;]\s*\d+)*)\]/g)) {
    for (const n of m[1].split(/[,;]/)) found.add(Number(n));
  }
  return [...found].sort((a, b) => a - b);
}

/** Retire les citations « [2] » du texte montré à l'utilisateur. */
export function withoutCitations(text: string): string {
  return text
    .replace(/\s*\[\d+(?:\s*[,;]\s*\d+)*\]/g, '')
    .replace(/\s+([.,;:!?])/g, '$1')
    .trim();
}

function squash(text: string): string {
  return text
    .replace(/\s*\n+\s*/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/^[«"'\s]+|[»"'\s]+$/g, '')
    .trim();
}

/** Coupe à la dernière phrase entière qui tient dans `max` caractères (ou null si aucune). */
function cutAtSentence(text: string, max: number): string | null {
  if (text.length <= max) return text;
  const head = text.slice(0, max);
  const end = Math.max(head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '));
  const lastChar = /[.!?]$/.test(head) ? head.length : -1;
  const at = Math.max(end + 1, lastChar);
  return at >= INSIGHTS.summaryMinChars ? head.slice(0, at).trim() : null;
}

/** Résumé d'une note : une ou deux phrases, sans « Je ne sais pas », sans citation, de bonne longueur. */
export function checkSummary(raw: string): Checked<string> {
  const text = squash(withoutCitations(raw));
  if (text === '') return { ok: false, reason: 'empty' };
  if (saysUnknown(text) || text.length < INSIGHTS.summaryMinChars) return { ok: false, reason: 'too-short' };
  const cut = cutAtSentence(text, INSIGHTS.summaryMaxChars);
  return cut ? { ok: true, value: cut } : { ok: false, reason: 'too-long' };
}

/**
 * Tags proposés : le modèle répond par des mots séparés par des virgules. Seuls les tags d'un seul mot
 * sont gardés (comme ceux de l'app), sans « # », en minuscules, sans doublon, sans ceux déjà dans la note.
 */
export function checkTags(raw: string, existing: string[]): Checked<string[]> {
  const have = new Set(existing.map((t) => t.toLocaleLowerCase('fr')));
  const out: string[] = [];
  for (const piece of raw.split(/[,;\n]/)) {
    const tag = piece
      .trim()
      .replace(/^[-*•\d.)\s]+/, '')
      .replace(/^#/, '')
      .toLocaleLowerCase('fr');
    if (!/^[\p{L}\p{N}][\p{L}\p{N}_-]*$/u.test(tag) || tag.length > TAG_MAX_LENGTH) continue;
    if (have.has(tag) || out.includes(tag)) continue;
    out.push(tag);
    if (out.length === INSIGHTS.maxTags) break;
  }
  return out.length > 0 ? { ok: true, value: out } : { ok: false, reason: 'no-tag' };
}

export type Answer = { kind: 'answer'; text: string; sources: number[] } | { kind: 'unknown' };

/**
 * Réponse à une question : elle doit citer au moins un extrait, uniquement parmi les `excerptCount`
 * extraits donnés (« [3] » quand il n'y en a que 2 est refusé). « Je ne sais pas » est accepté seul.
 * Un insight sans source est refusé (CLAUDE.md).
 */
export function checkAnswer(raw: string, excerptCount: number): Checked<Answer> {
  const text = squash(raw);
  if (text === '') return { ok: false, reason: 'empty' };
  const sources = citedSources(text);
  if (saysUnknown(text) && sources.length === 0) return { ok: true, value: { kind: 'unknown' } };
  if (sources.length === 0) return { ok: false, reason: 'no-source' };
  if (sources.some((n) => n < 1 || n > excerptCount)) return { ok: false, reason: 'bad-source' };
  const shown = withoutCitations(text);
  if (shown.length > INSIGHTS.answerMaxChars) return { ok: false, reason: 'too-long' };
  if (shown === '') return { ok: false, reason: 'empty' };
  return { ok: true, value: { kind: 'answer', text: shown, sources } };
}

/** Texte comparé sans tenir compte des majuscules, des apostrophes, des espaces ni de la ponctuation autour. */
function normalizeForQuote(text: string): string {
  return text
    .replace(/^[ \t]*(?:[-*+•>]\s+|#{1,6}\s+|\d+[.)]\s+)?(?:\[[ xX]\]\s+)?/gm, '')
    .replace(/(\*\*|__|`)/g, '')
    .toLocaleLowerCase('fr')
    .replace(/[’‘`]/g, "'")
    .replace(/[«»"“”]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Ligne de note montrée à l'utilisateur : sans puce, titre ni gras Markdown. */
function plainLine(line: string): string {
  return line
    .replace(/^[ \t]*(?:[-*+•>]\s+|#{1,6}\s+|\d+[.)]\s+)?(?:\[[ xX]\]\s+)?/, '')
    .replace(/(\*\*|__|`)/g, '')
    .trim();
}

/** Découpe une note en phrases (fin de phrase ou saut de ligne). */
function sentencesOf(text: string): string[] {
  return text.split(/(?<=[.!?])\s+|\n+/).map((x) => x.trim()).filter((x) => x !== '');
}

/**
 * Réponse « extraite » : le modèle doit recopier une phrase de l'extrait, ou écrire « Non ». Une phrase
 * qui ne figure pas mot pour mot dans la note est refusée (invention) : l'app sait ainsi de quelle
 * note vient la réponse, sans croire le modèle sur parole. Une réponse courte (« 21 km ») est acceptée
 * si elle contient un vrai mot ou un chiffre ; l'app montre alors la phrase entière de la note.
 */
export function checkQuote(raw: string, noteText: string): Checked<string> {
  const text = raw.replace(/^[«"“\s]+|[»"”\s]+$/g, '').trim();
  if (text === '') return { ok: false, reason: 'empty' };
  if (/^non\b[\s.!]*$/i.test(text) || (saysUnknown(text) && text.length < 40)) return { ok: false, reason: 'no-answer' };
  const clean = text.replace(/^\[\d+\]\s*/, '');
  const needle = normalizeForQuote(clean).replace(/^[.\s]+|[\s]+$/g, '');
  const bare = needle.replace(/[.!?…]+$/, '');
  if (bare.length < INSIGHTS.quoteMinChars || !/\d|[\p{L}]{3,}/u.test(bare)) return { ok: false, reason: 'bad-quote' };
  if (!normalizeForQuote(noteText).includes(bare)) return { ok: false, reason: 'bad-quote' };
  const whole = sentencesOf(noteText).find((s) => normalizeForQuote(s).includes(bare));
  return { ok: true, value: whole ? plainLine(whole) : clean };
}
