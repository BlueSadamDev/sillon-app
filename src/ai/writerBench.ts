// Banc d'essai du lot 4 : les vraies consignes et le vrai gardien, sur des notes FICTIVES.
// Chaque tâche dit si la réponse du modèle serait acceptée, et pourquoi sinon.
import { ASK_NOTES } from './__fixtures__/ask-fr';
import { FIXTURE_NOTES, type FixtureNote } from './__fixtures__/notes-fr';
import { FIXTURE_QUESTIONS, type FixtureQuestion } from './__fixtures__/questions-fr';
import { checkAnswer, checkSummary, checkTags, type Checked } from './guard';
import { questionMessages, summaryMessages, tagsMessages } from './prompts';
import type { Quote } from './insights';
import { COMPARED_MODEL } from './settings';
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

/** Mêmes tâches pour chaque modèle comparé : résumé et tags de quatre notes fictives, de la courte à la longue. */
export function compareTasks(): BenchTask[] {
  return ['sommeil', 'cadeaux', 'maison', 'reunion'].flatMap((id) => {
    const n = ASK_NOTES.find((x) => x.id === id)!;
    return [
      { label: `Résumé « ${n.title} »`, messages: summaryMessages(n), check: (a: string) => verdict(checkSummary(a), (v) => `${v.length} caractères`) },
      { label: `Tags « ${n.title} »`, messages: tagsMessages(n), check: (a: string) => verdict(checkTags(a, []), (v) => v.map((x) => `#${x}`).join(' ')) },
    ];
  });
}

export function isComparedModel(file: { name: string; sizeBytes: number }): boolean {
  return COMPARED_MODEL.namePattern.test(file.name) && file.sizeBytes >= COMPARED_MODEL.minBytes && file.sizeBytes <= COMPARED_MODEL.maxBytes;
}

export function knownComparedVersion(sha256: string): string | null {
  return COMPARED_MODEL.known.find((k) => k.sha256 === sha256.trim().toLowerCase())?.name ?? null;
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

export function questionMessagesFor(c: QuestionCase): ChatMessage[] {
  return questionMessages(c.question.text, c.excerpts);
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

/** Verdict sur la recherche extrait par extrait : bonne phrase de la bonne note, ou bon refus. */
export function evaluateQuotes(c: QuestionCase, quotes: Quote[]): { ok: boolean; wrongLeads: number; detail: string } {
  const own = c.question.noteId;
  const wrongLeads = quotes.filter((q) => q.noteId !== own).length;
  if (own === null) {
    return quotes.length === 0
      ? { ok: true, wrongLeads: 0, detail: 'refus correct' }
      : { ok: false, wrongLeads, detail: `a trouvé une phrase : « ${quotes[0].quote.slice(0, 70)} »` };
  }
  const mine = quotes.find((q) => q.noteId === own);
  if (!mine) return { ok: false, wrongLeads, detail: quotes.length ? 'phrase d’une autre note' : 'n’a rien trouvé' };
  const word = !c.question.expects || mine.quote.toLowerCase().includes(c.question.expects);
  return { ok: word, wrongLeads, detail: word ? 'bonne phrase, bonne note' : `phrase sans « ${c.question.expects} » : « ${mine.quote.slice(0, 70)} »` };
}
