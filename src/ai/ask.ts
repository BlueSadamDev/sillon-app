// Question posée à ses notes (lot 4, étape 4). L'app cherche les passages proches, par les mots et par
// le sens, et montre le texte même des notes : rien n'est rédigé, donc rien ne peut être inventé.
// Une phrase est mise en avant si elle répond nettement mieux que les autres. Sans interface.
import { plainText } from '@/notes/search';

import type { EmbeddingEngine } from './indexer';
import { queryText } from './noteText';
import { type Found, findPassages, passageText, type PassageVectors, type SearchNote } from './passages';
import { PASSAGES } from './settings';
import { cosine } from './similarity';

/** Passages proches de la question. Sans modèle de sens (`engine` null) : par les mots seulement. */
export async function askNotes(
  question: string,
  notes: SearchNote[],
  vectors: PassageVectors,
  engine: EmbeddingEngine | null,
): Promise<{ found: Found[]; queryVector: ArrayLike<number> | null }> {
  if (question.trim() === '') return { found: [], queryVector: null };
  // Si le modèle de sens échoue, la recherche par les mots répond quand même.
  const queryVector = engine ? await engine.embed(queryText(question)).catch(() => null) : null;
  return { found: findPassages(question, notes, queryVector, vectors), queryVector };
}

/** Où en est la recherche par le sens pour la question posée. */
export type Sense = 'running' | 'ok' | 'absent' | 'slow' | 'failed';

export type Step = {
  found: Found[];
  sense: Sense;
  /** Phrase à mettre en gras, calculée en dernier. */
  highlight: { noteId: string; index: number; line: string } | null;
  /** Pour la ligne de diagnostic : des nombres seulement, jamais le texte des notes. */
  notes: number;
  read: number;
};

/** Abandonne après `ms` : un moteur qui ne répond pas ne doit pas laisser l'écran muet. */
function within<T>(promise: Promise<T>, ms: number): Promise<T | 'slow'> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve('slow'), ms);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

/**
 * La recherche en trois temps, chacun montré dès qu'il est prêt : par les mots (sans modèle), puis
 * par le sens, puis la phrase en gras. Un modèle lent ou en panne laisse les résultats par les mots.
 */
export async function askSteps(
  question: string,
  notes: SearchNote[],
  loadVectors: () => Promise<PassageVectors>,
  engine: EmbeddingEngine | null,
  onStep: (step: Step) => void,
  timeoutMs: number = PASSAGES.senseTimeoutMs,
): Promise<void> {
  const words = findPassages(question, notes);
  const base = { found: words, highlight: null, notes: notes.length, read: 0 };
  onStep({ ...base, sense: engine ? 'running' : 'absent' });
  if (!engine) return;
  let read = 0;
  try {
    const sense = await within(
      loadVectors().then((vectors) => {
        read = vectors.size;
        return askNotes(question, notes, vectors, engine);
      }),
      timeoutMs,
    );
    if (sense === 'slow') return onStep({ ...base, read, sense: 'slow' });
    if (!sense.queryVector) return onStep({ ...base, read, sense: 'failed' });
    const step: Step = { ...base, found: sense.found, read, sense: 'ok' };
    onStep(step);
    const highlight = await within(bestLine(sense.queryVector, sense.found, engine), timeoutMs).catch(() => null);
    if (highlight && highlight !== 'slow') onStep({ ...step, highlight });
  } catch {
    onStep({ ...base, read, sense: 'failed' });
  }
}

/** Lignes et phrases d'un passage, telles qu'elles y sont écrites (« 1. » et « M. » ne finissent pas une phrase). */
export function linesOf(text: string): string[] {
  return text
    .split(/(?<=[.!?…])(?<!^\s*\d+\.)(?<!\bM\.)\s+|\n+/m)
    .map((l) => l.trim())
    .filter((l) => l !== '');
}

/** La phrase qui répond nettement mieux que les autres, ou null. */
export async function bestLine(
  queryVector: ArrayLike<number>,
  found: Found[],
  engine: EmbeddingEngine,
): Promise<{ noteId: string; index: number; line: string } | null> {
  const lines = found.flatMap((p) => linesOf(p.text).map((line) => ({ p, line }))).slice(0, PASSAGES.maxLines);
  if (lines.length < 2) return null;
  const scored = [];
  for (const { p, line } of lines) {
    scored.push({ p, line, score: cosine(queryVector, await engine.embed(passageText(p, line))) });
  }
  scored.sort((a, b) => b.score - a.score);
  const [first, second] = scored;
  if (first.score < PASSAGES.lineMinSense || first.score - second.score < PASSAGES.lineMargin) return null;
  return { noteId: first.p.noteId, index: first.p.index, line: first.line };
}

/** Texte d'un passage prêt à afficher, ligne par ligne, sans signes Markdown ; `strong` : la phrase mise en avant. */
export function displayLines(text: string, strongLine: string | null): { text: string; strong: boolean }[][] {
  return text
    .split('\n')
    .filter((raw) => raw.trim() !== '')
    .map((raw) => {
      const bullet = /^\s*[-*+•]\s/.test(raw) ? '• ' : (/^\s*\d+[.)]\s/.exec(raw)?.[0].trimStart() ?? '');
      const parts = linesOf(raw).map((l) => ({ text: plainText(l), strong: l === strongLine }));
      return parts
        .filter((p) => p.text !== '')
        .map((p, i) => ({ ...p, text: (i === 0 ? bullet : ' ') + p.text }));
    })
    .filter((line) => line.length > 0);
}
