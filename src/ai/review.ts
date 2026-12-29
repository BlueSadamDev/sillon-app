// Le bilan de la semaine (lot 4) : ce qu'on n'aurait pas retrouvé seul. Tout est calculé par l'app à
// partir des notes (dates, cases, proximité par le sens) ; aucun texte n'est rédigé par un modèle, et
// chaque élément renvoie à sa note. Calculs purs, sans base ni interface.
import { plainText } from '@/notes/search';
import type { Note } from '@/notes/types';

import { textHash } from './noteText';
import { REVIEW } from './settings';
import { cosine } from './similarity';

const DAY = 24 * 60 * 60 * 1000;

export type Echo = { recentId: string; oldId: string };
export type OpenLine = { noteId: string; line: string; kind: 'task' | 'question' };
export type Review = {
  /** Dimanche qui commence la semaine du bilan (« 2026-12-27 »). */
  week: string;
  echoes: Echo[];
  open: OpenLine[];
  rediscover: string | null;
};

/** Le dimanche qui commence la semaine de `now`, à l'heure du téléphone. */
export function weekKey(now: number): string {
  const d = new Date(now);
  const sunday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());
  const two = (n: number) => String(n).padStart(2, '0');
  return `${sunday.getFullYear()}-${two(sunday.getMonth() + 1)}-${two(sunday.getDate())}`;
}

/** Cases non cochées et questions d'une note, telles qu'elles y sont écrites (hors blocs de code). */
export function openLines(body: string): { line: string; kind: OpenLine['kind'] }[] {
  const out: { line: string; kind: OpenLine['kind'] }[] = [];
  let code = false;
  for (const raw of body.split('\n')) {
    const line = raw.trim();
    if (/^(```|~~~)/.test(line)) code = !code;
    else if (code) continue;
    else if (/^(?:[-*+]|\d+[.)])\s+\[ \]\s+\S/.test(line)) out.push({ line, kind: 'task' });
    else if (line.endsWith('?') && !/\[[xX]\]/.test(line) && plainText(line).length >= REVIEW.minQuestionChars)
      out.push({ line, kind: 'question' });
  }
  return out;
}

/** Texte affiché d'une case ou d'une question, sans les signes Markdown. */
export function openText(line: string): string {
  return plainText(line).replace(/^(?:[-*+]\s+)?\[ \]\s*/, '').trim();
}

type Vectors = Map<string, ArrayLike<number>>;

export function buildReview(notes: Note[], vectors: Vectors, now: number): Review {
  const week = weekKey(now);
  // Une note archivée a été mise de côté exprès : le bilan ne la ramène pas.
  const alive = notes.filter((n) => n.deletedAt === null && n.archivedAt === null);
  const still = (n: Note, days: number) => n.updatedAt <= now - days * DAY;

  const recent = alive.filter((n) => n.updatedAt > now - REVIEW.recentDays * DAY);
  const old = alive.filter((n) => still(n, REVIEW.echoOldDays));
  const pairs: (Echo & { score: number })[] = [];
  for (const r of recent) {
    for (const o of old) {
      const a = vectors.get(r.id);
      const b = vectors.get(o.id);
      if (!a || !b || a.length === 0 || a.length !== b.length) continue;
      const score = cosine(a, b);
      if (score >= REVIEW.echoMinSense) pairs.push({ recentId: r.id, oldId: o.id, score });
    }
  }
  pairs.sort((x, y) => y.score - x.score || x.oldId.localeCompare(y.oldId));
  const echoes: Echo[] = [];
  for (const { recentId, oldId } of pairs) {
    if (echoes.length >= REVIEW.maxEchoes) break;
    // Chaque note n'apparaît qu'une fois.
    if (echoes.some((e) => e.recentId === recentId || e.oldId === oldId)) continue;
    echoes.push({ recentId, oldId });
  }

  const open = alive
    .filter((n) => still(n, REVIEW.openDays))
    // Les plus récemment laissées d'abord : elles ont le plus de chances d'être encore utiles.
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .flatMap((n) => openLines(n.body).slice(0, REVIEW.maxOpenPerNote).map((o) => ({ noteId: n.id, ...o })))
    .slice(0, REVIEW.maxOpen);

  // Une note au hasard, mais la même toute la semaine, et pas déjà montrée plus haut.
  const shown = new Set([...echoes.map((e) => e.oldId), ...open.map((o) => o.noteId)]);
  const forgotten = alive
    .filter((n) => still(n, REVIEW.rediscoverDays) && !shown.has(n.id) && plainText(n.body) !== '')
    .sort((a, b) => textHash(week + a.id).localeCompare(textHash(week + b.id)));

  return { week, echoes, open, rediscover: forgotten[0]?.id ?? null };
}

export function isEmptyReview(r: Review): boolean {
  return r.echoes.length === 0 && r.open.length === 0 && r.rediscover === null;
}

/** Ce que la carte d'accueil annonce : le plus parlant du bilan, ou null s'il est vide. */
export type Headline =
  | { kind: 'echo'; recentId: string; oldId: string }
  | { kind: 'open'; count: number }
  | { kind: 'rediscover'; noteId: string };

export function headline(r: Review): Headline | null {
  if (r.echoes.length > 0) return { kind: 'echo', ...r.echoes[0] };
  if (r.open.length > 0) return { kind: 'open', count: r.open.length };
  return r.rediscover !== null ? { kind: 'rediscover', noteId: r.rediscover } : null;
}

/** Retire ce qui n'est plus vrai depuis le calcul : note supprimée ou archivée, case cochée, ligne effacée. */
export function stillTrue(review: Review, notes: Note[]): Review {
  const alive = new Map(notes.filter((n) => n.deletedAt === null && n.archivedAt === null).map((n) => [n.id, n]));
  return {
    week: review.week,
    echoes: review.echoes.filter((e) => alive.has(e.recentId) && alive.has(e.oldId)),
    open: review.open.filter((o) => openLines(alive.get(o.noteId)?.body ?? '').some((l) => l.line === o.line)),
    rediscover: review.rediscover !== null && alive.has(review.rediscover) ? review.rediscover : null,
  };
}
