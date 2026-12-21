// Banc d'essai du lot 4 : les vraies consignes et le vrai gardien, sur des notes FICTIVES.
// Chaque tâche dit si la réponse du modèle serait acceptée, et pourquoi sinon.
import { FIXTURE_NOTES } from './__fixtures__/notes-fr';
import { checkAnswer, checkSummary, checkTags, type Checked } from './guard';
import { questionMessages, summaryMessages, tagsMessages } from './prompts';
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

export function benchTasks(): BenchTask[] {
  const trio = [note('course'), note('jardin'), note('recette')]; // la bonne note est l'extrait [2]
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
    {
      label: 'Question avec réponse (doit citer l’extrait 2)',
      messages: questionMessages('Quand faut-il repiquer les tomates ?', trio),
      check: (a) => {
        const r = checkAnswer(a, trio.length);
        if (!r.ok) return { ok: false, detail: `refusée par le gardien (${r.reason})` };
        if (r.value.kind !== 'answer') return { ok: false, detail: 'a dit « Je ne sais pas » à tort' };
        const good = r.value.sources.join(',') === '2' && /mai/i.test(r.value.text);
        return { ok: good, detail: good ? 'cite l’extrait 2, parle de mai' : `cite ${r.value.sources.join(', ')}` };
      },
    },
    {
      label: 'Question sans réponse (doit dire « Je ne sais pas »)',
      messages: questionMessages('Quel est le code de la porte d’entrée ?', trio),
      check: (a) => {
        const r = checkAnswer(a, trio.length);
        const good = r.ok && r.value.kind === 'unknown';
        return { ok: good, detail: good ? 'refus correct' : 'a inventé une réponse' };
      },
    },
  ];
}
