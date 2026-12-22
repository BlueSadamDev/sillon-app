// Question posée à ses notes (lot 4, étape 4). L'app choisit les notes (proches par le sens), le modèle
// ne fait que recopier la phrase qui répond, et l'app vérifie. Sans note proche, le modèle n'est même
// pas appelé : la réponse « Je ne sais pas » est décidée par l'app. Calculs purs, sans interface.
import { findQuotes } from './insights';
import { INSIGHTS } from './settings';
import type { WriterEngine } from './writerEngine';

export type Candidate = { id: string; title: string; body: string };
export type Asked = { kind: 'unknown' } | { kind: 'found'; quotes: { noteId: string; quote: string }[] };

export async function askNotes(engine: Pick<WriterEngine, 'write'>, question: string, candidates: Candidate[]): Promise<Asked> {
  if (question.trim() === '' || candidates.length === 0) return { kind: 'unknown' };
  const used = candidates.slice(0, INSIGHTS.maxExcerpts).map((c) => ({ ...c, body: c.body.slice(0, INSIGHTS.noteChars) }));
  const quotes = await findQuotes(engine, question, used, INSIGHTS.maxQuotes);
  return quotes.length === 0 ? { kind: 'unknown' } : { kind: 'found', quotes };
}
