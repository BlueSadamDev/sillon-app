// Lot 7.0 (banc d'essai) : appairage de deux appareils par QR code (étude, section 5.3).
// 1. La tablette affiche un QR code « rejoindre » : sa clé de signature, sa clé de boîte, un identifiant
//    d'appairage tiré au sort.
// 2. Le téléphone le scanne, calcule les quatre mots de vérification, puis affiche un QR code
//    « réponse » : sa clé de signature, le même identifiant, et la clé de coffre scellée pour la tablette.
// 3. La tablette scanne la réponse, calcule les mêmes quatre mots et ouvre la clé de coffre.
// Les fonctions cryptographiques sont passées en paramètre (libsodium sur l'appareil, @noble en test).

const PREFIX = 'SILLON-ESSAI-1';
const KEY = /^[A-Za-z0-9_-]{43}$/; // 32 octets en base64url
const ID = /^[A-Za-z0-9_-]{22}$/; // 16 octets en base64url
const SEALED = /^[A-Za-z0-9_-]{107}$/; // 32 + 48 octets en base64url

export type JoinCode = { sign: string; box: string; pairingId: string };
export type AcceptCode = { sign: string; pairingId: string; sealedVault: string };

export function joinText(c: JoinCode): string {
  return [PREFIX, 'join', c.sign, c.box, c.pairingId].join('|');
}

export function acceptText(c: AcceptCode): string {
  return [PREFIX, 'accept', c.sign, c.pairingId, c.sealedVault].join('|');
}

export function parseJoin(text: string): JoinCode | null {
  const p = text.split('|');
  if (p.length !== 5 || p[0] !== PREFIX || p[1] !== 'join') return null;
  if (!KEY.test(p[2]) || !KEY.test(p[3]) || !ID.test(p[4])) return null;
  return { sign: p[2], box: p[3], pairingId: p[4] };
}

export function parseAccept(text: string): AcceptCode | null {
  const p = text.split('|');
  if (p.length !== 5 || p[0] !== PREFIX || p[1] !== 'accept') return null;
  if (!KEY.test(p[2]) || !ID.test(p[3]) || !SEALED.test(p[4])) return null;
  return { sign: p[2], pairingId: p[3], sealedVault: p[4] };
}

/**
 * Quatre mots calculés à partir des deux clés de signature et de l'identifiant d'appairage, dans un
 * ordre qui ne dépend pas de l'appareil. Les deux écrans doivent afficher les mêmes : sinon, quelqu'un
 * s'est glissé entre les deux appareils.
 */
export function verificationWords(signA: string, signB: string, pairingId: string, hash16: (data: Uint8Array) => Uint8Array): string[] {
  const [first, second] = [signA, signB].sort();
  const digest = hash16(new TextEncoder().encode(`sillon-appairage-v0|${first}|${second}|${pairingId}`));
  return Array.from(digest.slice(0, 4), (b) => WORDS[b]);
}

/** Empreinte courte d'une clé de coffre, à comparer à l'œil sur les deux appareils (16 chiffres hexadécimaux). */
export function fingerprint(key: Uint8Array, hash16: (data: Uint8Array) => Uint8Array): string {
  const hex = Array.from(hash16(key).slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');
  return hex.match(/..../g)!.join(' ');
}

/** 256 mots courts et faciles à distinguer à l'oral (prototype : le lot 7 pourra en prendre davantage). */
export const WORDS = [
  'abeille', 'abricot', 'agneau', 'aigle', 'algue', 'amande', 'ananas', 'ancre',
  'anguille', 'antenne', 'arbre', 'arche', 'argile', 'armoire', 'arrosoir', 'artichaut',
  'atelier', 'aube', 'autruche', 'avion', 'avoine', 'badge', 'baleine', 'balcon',
  'bambou', 'banane', 'barque', 'bassin', 'bateau', 'bergerie', 'betterave', 'biche',
  'bison', 'blaireau', 'blouse', 'bobine', 'bocal', 'bougie', 'bouleau', 'boussole',
  'brebis', 'brioche', 'brouette', 'bruyère', 'buisson', 'cabane', 'cactus', 'cahier',
  'caillou', 'camion', 'canard', 'canne', 'capuche', 'carotte', 'castor', 'cerise',
  'chalet', 'chameau', 'chapeau', 'chaton', 'chemin', 'chêne', 'cheval', 'chouette',
  'cigale', 'citron', 'clairière', 'clocher', 'coccinelle', 'colline', 'comète', 'compas',
  'concombre', 'coquelicot', 'corbeau', 'cordage', 'courge', 'crayon', 'crevette', 'criquet',
  'cuillère', 'cygne', 'dauphin', 'dentelle', 'domino', 'dragon', 'dune', 'écharpe',
  'écureuil', 'enclume', 'épice', 'épinard', 'érable', 'escargot', 'étable', 'étoile',
  'faucon', 'fenouil', 'fenêtre', 'fermier', 'flamant', 'flûte', 'fontaine', 'forêt',
  'fougère', 'fourmi', 'framboise', 'frelon', 'fromage', 'fusée', 'gazelle', 'gendarme',
  'girafe', 'glacier', 'gland', 'goéland', 'gorille', 'grenier', 'grenouille', 'griffon',
  'grotte', 'guitare', 'hamac', 'hamster', 'hérisson', 'hibou', 'hirondelle', 'homard',
  'horloge', 'houblon', 'igloo', 'iguane', 'île', 'jaguar', 'jardin', 'jasmin',
  'jonquille', 'jument', 'kayak', 'kiwi', 'koala', 'lagune', 'lampion', 'lanterne',
  'lapin', 'laurier', 'lavande', 'lézard', 'libellule', 'lierre', 'limace', 'lionceau',
  'loutre', 'lucarne', 'lutin', 'luzerne', 'mandarine', 'manège', 'marmotte', 'marteau',
  'mélèze', 'mésange', 'meunier', 'miroir', 'moineau', 'montagne', 'moulin', 'mouette',
  'muguet', 'myrtille', 'navet', 'nénuphar', 'noisette', 'nuage', 'oasis', 'oignon',
  'olive', 'ombrelle', 'orage', 'orchidée', 'oreiller', 'ortie', 'otarie', 'ourson',
  'outarde', 'palmier', 'panda', 'panier', 'papillon', 'paquebot', 'parapluie', 'pastèque',
  'pélican', 'pelouse', 'perroquet', 'phare', 'piano', 'pigeon', 'pinceau', 'pivoine',
  'plage', 'plume', 'poireau', 'pommier', 'potager', 'poulain', 'prairie', 'puits',
  'quartz', 'radis', 'raisin', 'rameau', 'raquette', 'renard', 'requin', 'rivière',
  'roseau', 'rossignol', 'ruche', 'sablier', 'safran', 'salade', 'sapin', 'sardine',
  'saule', 'sauterelle', 'serpent', 'sifflet', 'sirène', 'soleil', 'sorbet', 'source',
  'tambour', 'tapis', 'taupe', 'théière', 'tigre', 'tilleul', 'tomate', 'tonneau',
  'tortue', 'toucan', 'tournesol', 'traîneau', 'trèfle', 'tulipe', 'vague', 'vallée',
  'vanille', 'verger', 'violon', 'voilier', 'volcan', 'wagon', 'yaourt', 'zèbre',
];
