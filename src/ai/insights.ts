// Les tâches d'insight du lot 4 : consigne → modèle → gardien, avec une nouvelle tentative si le
// gardien refuse. Calculs purs côté app ; le moteur est passé en paramètre (modèle simulé en test).
import { checkAnswer, checkQuote, checkSummary, checkTags, type Answer, type Refusal } from './guard';
import { questionMessages, quoteMessages, RETRY_REMINDER, summaryMessages, tagsMessages, type Excerpt } from './prompts';
import { INSIGHTS } from './settings';
import type { WriterEngine } from './writerEngine';
import type { ChatMessage } from './writer';

export type Outcome<T> = { ok: true; value: T } | { ok: false; reason: Refusal };

type Writer = Pick<WriterEngine, 'write'>;

/** Demande au modèle, vérifie, et recommence au plus INSIGHTS.retries fois si le gardien refuse. */
async function guarded<T>(
  engine: Writer,
  messages: ChatMessage[],
  check: (raw: string) => { ok: true; value: T } | { ok: false; reason: Refusal },
): Promise<Outcome<T>> {
  let last: Refusal = 'empty';
  for (let attempt = 0; attempt <= INSIGHTS.retries; attempt++) {
    const raw = await engine.write(attempt === 0 ? messages : [...messages, RETRY_REMINDER]);
    const res = check(raw);
    if (res.ok) return res;
    last = res.reason;
  }
  return { ok: false, reason: last };
}

export function summarizeNote(engine: Writer, note: Excerpt): Promise<Outcome<string>> {
  return guarded(engine, summaryMessages(note), checkSummary);
}

/** `existing` : les tags déjà écrits dans la note (jamais reproposés). */
export function proposeTags(engine: Writer, note: Excerpt, existing: string[]): Promise<Outcome<string[]>> {
  return guarded(engine, tagsMessages(note), (raw) => checkTags(raw, existing));
}

/**
 * Réponse à une question à partir d'extraits choisis par l'app. `sources[i]` est la note de l'extrait
 * [i + 1] : le résultat renvoie les identifiants des notes citées, jamais des numéros d'extrait.
 */
export async function answerQuestion(
  engine: Writer,
  question: string,
  excerpts: (Excerpt & { id: string })[],
): Promise<Outcome<{ kind: 'unknown' } | { kind: 'answer'; text: string; noteIds: string[] }>> {
  const used = excerpts.slice(0, INSIGHTS.maxExcerpts);
  const res = await guarded<Answer>(engine, questionMessages(question, used), (raw) => checkAnswer(raw, used.length));
  if (!res.ok) return res;
  if (res.value.kind === 'unknown') return { ok: true, value: { kind: 'unknown' } };
  return { ok: true, value: { kind: 'answer', text: res.value.text, noteIds: res.value.sources.map((n) => used[n - 1].id) } };
}

export type Quote = { noteId: string; quote: string };

/**
 * Cherche la réponse extrait par extrait : pour chaque note, le modèle recopie la phrase qui répond
 * (ou dit « Non »), et l'app vérifie que la phrase figure bien dans la note. La source d'une réponse
 * est donc connue par construction. S'arrête après `stopAfter` phrases trouvées (toutes, par défaut).
 * Aucune phrase trouvée = « Je ne sais pas ».
 */
export async function findQuotes(
  engine: Writer,
  question: string,
  excerpts: (Excerpt & { id: string })[],
  stopAfter: number = INSIGHTS.maxExcerpts,
): Promise<Quote[]> {
  const found: Quote[] = [];
  for (const ex of excerpts.slice(0, INSIGHTS.maxExcerpts)) {
    const text = `${ex.title}\n${ex.body}`;
    let messages = quoteMessages(question, ex);
    for (let attempt = 0; attempt <= INSIGHTS.retries; attempt++) {
      const res = checkQuote(await engine.write(messages), text);
      if (res.ok) {
        found.push({ noteId: ex.id, quote: res.value });
        break;
      }
      if (res.reason === 'no-answer') break;
      messages = [...quoteMessages(question, ex), RETRY_REMINDER];
    }
    if (found.length >= stopAfter) break;
  }
  return found;
}
