// Notes et questions FICTIVES pour la recherche des questions (lot 4) : notes longues, listes, réponse
// loin dans la note, prises de notes télégraphiques. Aucune vraie note.
import { FIXTURE_NOTES, type FixtureNote } from './notes-fr';

const VISITE =
  'Arrivée vers 14 h, beaucoup de monde dans le hall. Paul gare la voiture au parking nord, prévoir de la monnaie. ' +
  'Le plan distribué à l’entrée est mal fait : les allées ne se suivent pas. ';

export const LONG_NOTES: FixtureNote[] = [
  {
    id: 'salon',
    title: 'Salon de novembre',
    body:
      `${VISITE}\n\nDiscussion avec un caviste sur la conservation : garder les bouteilles couchées, au frais et à l’abri de la lumière.\n\n` +
      `${VISITE.repeat(4)}\n\n## Vins à retenir\n\n- Chinon Les Granges fictives 2021, 9 euros\n- Sancerre blanc Domaine Imaginaire\n- Morgon Côte Inventée, à boire dans deux ans\n- Muscadet du Port Rêvé\n\n## Retour\n\nTrain de 19 h 12, arrivé en retard.`,
  },
  {
    id: 'maison',
    title: 'Travaux maison',
    body:
      '## Salle de bain\nLe plombier passe mardi à 8 h. Devis accepté : 2 400 euros.\nCarrelage gris clair, joints blancs.\n\n' +
      '## Cuisine\nPlan de travail en chêne. Reste à choisir la hotte.\n\n' +
      '## Peinture\nSalon : blanc cassé, référence BC-204.\nChambre : vert sauge.\nPrévoir deux couches et une sous-couche.\n\n' +
      '## Artisans\n- Plombier : M. Fictif, 01 00 00 00 00\n- Électricien : Mme Exemple',
  },
  {
    id: 'cadeaux',
    title: 'Idées cadeaux',
    body: 'Maman : écharpe en laine, bon pour un massage\nPapa : lampe frontale\nLéa : jeu de société coopératif\n\nBudget max 40 € chacun',
  },
  {
    id: 'medecin',
    title: 'Rdv santé',
    body: 'Dentiste le 14 janvier à 9 h 30.\nOphtalmo : rappeler en mars, pas de place avant.\nVaccin tétanos fait en 2019, rappel dans 20 ans.',
  },
  {
    id: 'series',
    title: 'À regarder',
    body: '- [ ] Le Phare des brumes (série policière, 6 épisodes)\n- [x] Les Oubliés du quai\n- [ ] documentaire sur les baleines\n- [ ] film de Noël avec les enfants',
  },
  {
    id: 'reunion',
    title: 'Point équipe',
    body: `${'On passe en revue les sujets ouverts, chacun donne son avancement et ses blocages. '.repeat(14)}\n\nDécision : on repousse la mise en ligne au 3 février.\nCamille s’occupe de prévenir les clients.\nLe budget formation est validé.`,
  },
  {
    id: 'cave',
    title: 'Cave',
    body: 'il reste 3 bouteilles de cidre, 1 rosé. racheter du rouge pour les fêtes',
  },
  {
    id: 'vélo',
    title: 'Vélo',
    body: 'Pression des pneus : 4 bars. Chaîne à graisser tous les 300 km. Code de l’antivol dans le tiroir de l’entrée.',
  },
];

export const ASK_NOTES: FixtureNote[] = [...FIXTURE_NOTES, ...LONG_NOTES];

/** `expects` : ce que le bon passage contient. null : aucune note ne répond. */
export type AskCase = { question: string; noteId: string | null; expects?: string };

export const ASK_CASES: AskCase[] = [
  { question: 'Quels vins choisir ?', noteId: 'salon', expects: 'Sancerre' },
  { question: 'Quel vin je dois acheter', noteId: 'salon', expects: 'Sancerre' },
  { question: 'Les bouteilles qui m’ont plu au salon ?', noteId: 'salon', expects: 'Sancerre' },
  { question: 'Quand vient le plombier ?', noteId: 'maison', expects: 'mardi à 8 h' },
  { question: 'Quelle couleur pour la chambre ?', noteId: 'maison', expects: 'vert sauge' },
  { question: 'Qu’offrir à ma mère ?', noteId: 'cadeaux', expects: 'écharpe' },
  { question: 'Quand est mon rendez-vous chez le dentiste ?', noteId: 'medecin', expects: '14 janvier' },
  { question: 'Qu’est-ce que je peux regarder comme série ?', noteId: 'series', expects: 'Phare des brumes' },
  { question: 'À quelle date est repoussée la mise en ligne ?', noteId: 'reunion', expects: '3 février' },
  { question: 'Qui prévient les clients ?', noteId: 'reunion', expects: 'Camille' },
  { question: 'À combien gonfler mes roues ?', noteId: 'vélo', expects: '4 bars' },
  { question: 'Quel lait ajoute-t-on au curry ?', noteId: 'recette', expects: 'lait de coco' },
  { question: 'Quand repiquer les tomates ?', noteId: 'jardin', expects: 'mai' },
  { question: 'Combien de kilomètres dois-je courir en avril ?', noteId: 'course', expects: '21 km' },
  { question: 'Pourquoi je dors mal ?', noteId: 'sommeil', expects: 'écrans' },
  { question: 'Où dormir au Portugal ?', noteId: 'voyage', expects: 'place du Commerce' },
  { question: 'Quelle est la capitale de l’Australie ?', noteId: null },
  { question: 'Comment réparer une fuite de radiateur ?', noteId: null },
  { question: 'Quel est le nom du chien de la voisine ?', noteId: null },
  { question: 'Qui a gagné la coupe du monde de football ?', noteId: null },
  { question: 'Quel est le mot de passe du wifi ?', noteId: null },
];
