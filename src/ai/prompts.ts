// Consignes données au modèle de rédaction (lot 4). Calculs purs. L'app prépare, le modèle formule :
// il ne reçoit que des extraits choisis par l'app et doit s'y tenir.
import { INSIGHTS } from './settings';
import type { ChatMessage } from './writer';

export type Excerpt = { title: string; body: string };

const SYSTEM =
  // Pas de nom ici : avec « Tu es Sillon », le modèle écrivait « Sillon a eu des nuits agitées ».
  'Tu relis des notes personnelles. Tu écris en français, de façon sobre et brève, ' +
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

const UNKNOWN_RULE = 'Si aucun extrait ne contient la réponse, réponds exactement : « Je ne sais pas. »';

/** Question posée sur plusieurs extraits à la fois, avec citations [1], [2]… (formulation A du banc d'essai). */
export function questionMessages(question: string, excerpts: Excerpt[]): ChatMessage[] {
  const used = excerpts.slice(0, INSIGHTS.maxExcerpts);
  return [
    { role: 'system', content: SYSTEM },
    {
      role: 'user',
      content:
        `Extraits :\n\n${numberedExcerpts(used)}\n\nQuestion : ${question.trim()}\n\n` +
        'Réponds en une ou deux phrases, uniquement avec les extraits, et cite chaque extrait utilisé entre crochets, ' +
        `par exemple [1]. ${UNKNOWN_RULE}`,
    },
  ];
}

/**
 * Question posée sur UN extrait à la fois (formulation D) : le modèle recopie la phrase qui répond,
 * ou écrit « Non ». L'app vérifie que la phrase figure bien dans la note, et sait donc d'où elle vient.
 */
export function quoteMessages(question: string, excerpt: Excerpt): ChatMessage[] {
  return [
    { role: 'system', content: SYSTEM },
    {
      role: 'user',
      content:
        `Extrait :\n${note(excerpt, INSIGHTS.excerptChars)}\n\nQuestion : ${question.trim()}\n\n` +
        'Si l’extrait contient la réponse, recopie mot pour mot la phrase de l’extrait qui répond. ' +
        'Sinon, écris seulement : Non.',
    },
  ];
}

/** Rappel ajouté lors d'une nouvelle tentative, quand le gardien a refusé la première réponse. */
export const RETRY_REMINDER: ChatMessage = {
  role: 'user',
  content: 'Ta réponse ne respecte pas la consigne. Recommence en suivant exactement le format demandé.',
};
