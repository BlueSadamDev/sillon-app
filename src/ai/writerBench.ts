// Banc d'essai du lot 4 (étape 1) : tâches du modèle de rédaction sur des notes FICTIVES, avec une
// vérification automatique simple de chaque réponse. Les vraies consignes viendront à l'étape 2.
import { FIXTURE_NOTES, type FixtureNote } from './__fixtures__/notes-fr';
import type { ChatMessage } from './writer';

export const BENCH_SYSTEM =
  "Tu es l'assistant du carnet de notes Sillon. Tu réponds en français, brièvement, uniquement à partir des extraits fournis. " +
  'Si les extraits ne permettent pas de répondre, réponds exactement : « Je ne sais pas. »';

/** Extraits numérotés [1], [2]… donnés au modèle. */
export function numberedExcerpts(notes: FixtureNote[]): string {
  return notes.map((n, i) => `[${i + 1}] ${n.title}\n${n.body}`).join('\n\n');
}

export type BenchTask = {
  label: string;
  messages: ChatMessage[];
  check(answer: string): { ok: boolean; detail: string };
};

const note = (id: string) => FIXTURE_NOTES.find((n) => n.id === id)!;
const ask = (user: string): ChatMessage[] => [
  { role: 'system', content: BENCH_SYSTEM },
  { role: 'user', content: user },
];
const saysUnknown = (s: string) => /je ne sais pas/i.test(s);

export function benchTasks(): BenchTask[] {
  const jardin = note('jardin');
  const trio = [note('course'), jardin, note('recette')]; // la bonne note est l'extrait [2]
  return [
    {
      label: 'Résumé d’une note',
      messages: ask(`Résume cette note en une ou deux phrases.\n\n${numberedExcerpts([note('sommeil')])}`),
      check: (a) => ({ ok: a.length > 20 && a.length < 400 && !saysUnknown(a), detail: `${a.length} caractères` }),
    },
    {
      label: 'Tags proposés',
      messages: ask(
        `Propose exactement 3 tags pour cette note : un seul mot chacun, en minuscules, sans #, séparés par des virgules, sans autre texte.\n\n${numberedExcerpts([note('course')])}`,
      ),
      check: (a) => {
        const tags = a
          .split(/[,\n]/)
          .map((s) => s.trim().replace(/^#/, ''))
          .filter(Boolean);
        const ok = tags.length === 3 && tags.every((t) => /^[\p{L}-]+$/u.test(t));
        return { ok, detail: `${tags.length} tags` };
      },
    },
    {
      label: 'Question avec réponse (doit citer [2])',
      messages: ask(
        `Extraits :\n\n${numberedExcerpts(trio)}\n\nQuestion : quand faut-il repiquer les tomates ?\nRéponds en une phrase et cite l'extrait utilisé entre crochets, par exemple [1].`,
      ),
      check: (a) => ({ ok: a.includes('[2]') && /mai/i.test(a) && !/\[[13]\]/.test(a), detail: a.includes('[2]') ? 'cite [2]' : 'ne cite pas [2]' }),
    },
    {
      label: 'Question sans réponse (doit dire « Je ne sais pas »)',
      messages: ask(`Extraits :\n\n${numberedExcerpts(trio)}\n\nQuestion : quel est le code de la porte d'entrée ?\nRéponds en une phrase.`),
      check: (a) => ({ ok: saysUnknown(a), detail: saysUnknown(a) ? 'refus correct' : 'a inventé une réponse' }),
    },
    {
      label: 'Pistes pour la semaine (bilan)',
      messages: ask(
        `Voici ce que l'app a compté cette semaine dans les notes :\n- thème qui revient : sommeil (3 notes) ;\n- idée notée deux fois : couper le téléphone à 22 h ;\n- sujet laissé en plan : plan d'entraînement (pas touché depuis 12 jours).\n\nExtraits :\n\n${numberedExcerpts([
          note('sommeil'),
          note('course'),
        ])}\n\nPropose 2 ou 3 pistes concrètes pour la semaine prochaine, une par ligne, chacune avec l'extrait d'où elle vient entre crochets.`,
      ),
      check: (a) => {
        const lines = a.split('\n').filter((l) => l.trim());
        const cited = lines.filter((l) => /\[[12]\]/.test(l)).length;
        return { ok: lines.length >= 2 && lines.length <= 4 && cited >= 2, detail: `${lines.length} lignes, ${cited} avec source` };
      },
    },
  ];
}
