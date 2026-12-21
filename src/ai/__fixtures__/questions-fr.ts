// Questions FICTIVES sur les notes fictives de notes-fr.ts, pour mesurer la qualité des réponses du
// modèle de rédaction (lot 4). Aucune vraie note.
export type FixtureQuestion = {
  text: string;
  /** Note qui contient la réponse (null : aucune note ne répond, le modèle doit dire « Je ne sais pas »). */
  noteId: string | null;
  /** Mot ou nombre attendu dans la réponse (en minuscules). */
  expects?: string;
};

export const FIXTURE_QUESTIONS: FixtureQuestion[] = [
  { text: 'Combien de kilomètres dois-je courir en avril ?', noteId: 'course', expects: '21' },
  { text: 'De combien de temps le prototype est-il en retard ?', noteId: 'travail', expects: 'deux semaines' },
  { text: 'Combien de temps dure la respiration du matin ?', noteId: 'meditation', expects: 'dix minutes' },
  { text: 'Combien de jours dure le voyage à Lisbonne ?', noteId: 'voyage', expects: 'quatre' },
  { text: 'Combien de temps par jour faut-il jouer de la guitare ?', noteId: 'guitare', expects: 'quinze minutes' },
  { text: 'Quel lait ajoute-t-on au curry de lentilles ?', noteId: 'recette', expects: 'coco' },
  { text: 'Quel est le code de la porte d’entrée ?', noteId: null },
  { text: 'Quelle est la capitale de l’Australie ?', noteId: null },
  { text: 'Comment s’appelle la cliente de la réunion ?', noteId: null },
];
