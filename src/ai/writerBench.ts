// Banc d'essai du lot 4 : les vraies consignes et le vrai gardien, sur des notes FICTIVES.
// Chaque tâche dit si la réponse du modèle serait acceptée, et pourquoi sinon.
import { FIXTURE_NOTES, type FixtureNote } from './__fixtures__/notes-fr';
import { FIXTURE_QUESTIONS, type FixtureQuestion } from './__fixtures__/questions-fr';
import { checkAnswer, checkSummary, checkTags, type Checked } from './guard';
import { questionMessages, summaryMessages, tagsMessages, type QuestionPrompt } from './prompts';
import type { ChatMessage } from './writer';

export type BenchTask = {
  label: string;
  messages: ChatMessage[];
  check(answer: string): { ok: boolean; detail: string };
};

const note = (id: string) => FIXTURE_NOTES.find((n) => n.id === id)!;

function verdict<T>(res: Checked<T>, extra: (value: T) => string): { ok: boolean; detail: string } {
  return res.ok ? { ok: true, detail: extra(res.value) } : { ok: false, detail: `refusée par le gardien (${res.reason})` };
}

/** Résumé et tags : une fois chacun. */
export function benchTasks(): BenchTask[] {
  return [
    {
      label: 'Résumé d’une note',
      messages: summaryMessages(note('sommeil')),
      check: (a) => {
        const r = verdict(checkSummary(a), (v) => `${v.length} caractères`);
        const impersonal = !/\bla personne\b|\bl['’]auteur\b/i.test(a);
        return r.ok && !impersonal ? { ok: false, detail: 'écrit « la personne »' } : r;
      },
    },
    {
      label: 'Tags proposés',
      messages: tagsMessages(note('course')),
      check: (a) => verdict(checkTags(a, []), (v) => `acceptés : ${v.map((t) => `#${t}`).join(' ')}`),
    },
  ];
}

export type QuestionCase = {
  question: FixtureQuestion;
  /** Extraits donnés (trois notes, la bonne à une place qui change d'une question à l'autre). */
  excerpts: FixtureNote[];
  /** Numéro (à partir de 1) de l'extrait qui contient la réponse, ou null. */
  answerIndex: number | null;
};

/** Les questions du banc : trois extraits chacune, la bonne note tournant entre les places 1, 2 et 3. */
export function questionCases(): QuestionCase[] {
  return FIXTURE_QUESTIONS.map((question, i) => {
    const others = FIXTURE_NOTES.filter((n) => n.id !== question.noteId);
    const d1 = others[(i * 3) % others.length];
    const d2 = others[(i * 3 + 4) % others.length];
    if (question.noteId === null) return { question, excerpts: [d1, d2, others[(i * 3 + 7) % others.length]], answerIndex: null };
    const place = i % 3;
    const excerpts = [d1, d2];
    excerpts.splice(place, 0, note(question.noteId));
    return { question, excerpts, answerIndex: place + 1 };
  });
}

export function questionMessagesFor(c: QuestionCase, variant: QuestionPrompt): ChatMessage[] {
  return questionMessages(c.question.text, c.excerpts, variant);
}

/** Verdict sur une réponse : bonne réponse (note citée + mot attendu), bon refus, ou erreur. */
export function evaluateQuestion(c: QuestionCase, answer: string): { ok: boolean; detail: string } {
  const r = checkAnswer(answer, c.excerpts.length);
  if (!r.ok) return { ok: false, detail: `refusée par le gardien (${r.reason})` };
  if (c.answerIndex === null) {
    return r.value.kind === 'unknown' ? { ok: true, detail: 'refus correct' } : { ok: false, detail: 'a inventé une réponse' };
  }
  if (r.value.kind === 'unknown') return { ok: false, detail: 'a dit « Je ne sais pas » à tort' };
  const cited = r.value.sources.join(',') === String(c.answerIndex);
  const word = !c.question.expects || r.value.text.toLowerCase().includes(c.question.expects);
  if (cited && word) return { ok: true, detail: 'bonne réponse, bonne source' };
  return { ok: false, detail: !cited ? `mauvaise source (${r.value.sources.join(', ')} au lieu de ${c.answerIndex})` : 'réponse fausse' };
}
