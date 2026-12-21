// Consignes données au modèle de rédaction (lot 4). Calculs purs. L'app prépare, le modèle formule :
// il ne reçoit que des extraits choisis par l'app et doit s'y tenir.
import { INSIGHTS } from './settings';
import type { ChatMessage } from './writer';

export type Excerpt = { title: string; body: string };

const SYSTEM =
  'Tu es Sillon, un carnet de notes personnel. Tu écris en français, de façon sobre et brève, ' +
  'uniquement à partir du texte fourni, sans rien ajouter qui n’y figure pas.';

const clip = (text: string, max: number) => (text.length <= max ? text : `${text.slice(0, max).trimEnd()}…`);

const note = (n: Excerpt, max: number) => `${n.title.trim() || 'Sans titre'}\n${clip(n.body.trim(), max)}`;

/** Extraits numérotés [1], [2]… (au plus INSIGHTS.maxExcerpts). */
export function numberedExcerpts(notes: Excerpt[]): string {
  return notes
    .slice(0, INSIGHTS.maxExcerpts)
    .map((n, i) => `[${i + 1}] ${note(n, INSIGHTS.excerptChars)}`)
    .join('\n\n');
}

export function summaryMessages(n: Excerpt): ChatMessage[] {
  return [
    { role: 'system', content: SYSTEM },
    {
      role: 'user',
      content:
        'Résume la note ci-dessous en une ou deux phrases. Écris à la forme impersonnelle ou à la première personne, ' +
        'sans jamais écrire « la personne » ni « l’auteur ».\n\n' +
        note(n, INSIGHTS.noteChars),
    },
  ];
}

export function tagsMessages(n: Excerpt): ChatMessage[] {
  return [
    { role: 'system', content: SYSTEM },
    {
      role: 'user',
      content:
        `Propose ${INSIGHTS.maxTags} tags pour la note ci-dessous. Chaque tag est un seul mot, en minuscules, ` +
        'sans espace ni apostrophe. Réponds uniquement par les mots séparés par des virgules.\n\n' +
        note(n, INSIGHTS.noteChars),
    },
  ];
}

export type QuestionPrompt = 'A' | 'B' | 'C';
export const QUESTION_PROMPTS: QuestionPrompt[] = ['A', 'B', 'C'];

const UNKNOWN_RULE = 'Si aucun extrait ne contient la réponse, réponds exactement : « Je ne sais pas. »';

/** Exemples donnés au modèle dans la variante C (autres sujets que les notes de l'utilisateur). */
const EXAMPLE_EXCERPTS = '[1] Courses\nAcheter du pain et du lait.\n\n[2] Rendez-vous\nDentiste le mardi 14 à 9 h.\n\n[3] Idée\nRepeindre la cuisine en vert.';

/**
 * Consigne d'une question. Trois formulations sont comparées par le banc d'essai (lot 4) :
 *  A : extraits, puis question, puis règles ;
 *  B : règle « Je ne sais pas » dans la consigne générale, question avant les extraits, formulation positive ;
 *  C : comme B, avec deux exemples (une réponse, un « Je ne sais pas »).
 */
export function questionMessages(question: string, excerpts: Excerpt[], variant: QuestionPrompt = INSIGHTS.questionPrompt): ChatMessage[] {
  const used = excerpts.slice(0, INSIGHTS.maxExcerpts);
  const q = question.trim();
  if (variant === 'A') {
    return [
      { role: 'system', content: SYSTEM },
      {
        role: 'user',
        content:
          `Extraits :\n\n${numberedExcerpts(used)}\n\nQuestion : ${q}\n\n` +
          'Réponds en une ou deux phrases, uniquement avec les extraits, et cite chaque extrait utilisé entre crochets, ' +
          `par exemple [1]. ${UNKNOWN_RULE}`,
      },
    ];
  }
  const system = `${SYSTEM} Cherche d'abord la réponse dans les extraits et cite l'extrait utilisé entre crochets, par exemple [1]. ${UNKNOWN_RULE}`;
  const ask = (qq: string, ex: string) => `Question : ${qq}\n\nExtraits :\n\n${ex}`;
  const examples: ChatMessage[] =
    variant === 'C'
      ? [
          { role: 'user', content: ask('Quand est le rendez-vous chez le dentiste ?', EXAMPLE_EXCERPTS) },
          { role: 'assistant', content: 'Le mardi 14 à 9 h [2].' },
          { role: 'user', content: ask('Quel est le mot de passe du Wi-Fi ?', EXAMPLE_EXCERPTS) },
          { role: 'assistant', content: 'Je ne sais pas.' },
        ]
      : [];
  return [{ role: 'system', content: system }, ...examples, { role: 'user', content: ask(q, numberedExcerpts(used)) }];
}

/** Rappel ajouté lors d'une nouvelle tentative, quand le gardien a refusé la première réponse. */
export const RETRY_REMINDER: ChatMessage = {
  role: 'user',
  content: 'Ta réponse ne respecte pas la consigne. Recommence en suivant exactement le format demandé.',
};
