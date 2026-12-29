// Réglages de l'IA locale (CLAUDE.md : tous ici, jamais en dur ailleurs).
// Lot 0 : banc d'essai des embeddings. Lot 3 : modèle retenu, calcul des vecteurs, notes liées, recherche.

/** Paramètres du moteur llama.rn pour les embeddings. */
export const EMBEDDING_ENGINE = {
  /** Longueur maximale d'un texte (en jetons) : une note longue est tronquée au-delà. */
  contextTokens: 512,
  /** Cœurs du processeur utilisés (le S21 en a 8 ; 4 laisse l'app fluide). */
  threads: 4,
  /** Le S21 (Exynos, GPU Mali) n'a pas l'accélération GPU prise en charge par llama.rn. */
  gpuLayers: 0,
  /** Normalisation des vecteurs (2 = norme euclidienne), pour comparer par cosinus. */
  normalize: 2,
} as const;

/** Nombre de notes considérées comme « trouvées » pour la mesure top-3. */
export const BENCH_TOP_K = 3;

/** Dossier (dans l'espace privé de l'app) où sont rangés les modèles importés. */
export const MODELS_DIR = 'models';

/**
 * Chaque famille de modèles attend ses propres préfixes (indiqués par leurs auteurs).
 * La famille est reconnue d'après le nom du fichier importé.
 */
export type ModelFamily = {
  id: string;
  label: string;
  /** Morceau de nom de fichier qui identifie la famille (en minuscules). */
  match: string;
  queryPrefix: string;
  documentPrefix: string;
};

export const MODEL_FAMILIES: ModelFamily[] = [
  {
    id: 'e5',
    label: 'multilingual-e5',
    match: 'e5',
    queryPrefix: 'query: ',
    documentPrefix: 'passage: ',
  },
  {
    id: 'embeddinggemma',
    label: 'EmbeddingGemma',
    match: 'gemma',
    queryPrefix: 'task: search result | query: ',
    documentPrefix: 'title: none | text: ',
  },
  {
    id: 'qwen3',
    label: 'Qwen3-Embedding',
    match: 'qwen3',
    queryPrefix: 'Instruct: Given a search query, retrieve relevant personal notes\nQuery: ',
    documentPrefix: '',
  },
];

/** Famille par défaut si le nom du fichier n'est pas reconnu : aucun préfixe. */
export const UNKNOWN_FAMILY: ModelFamily = {
  id: 'unknown',
  label: 'Modèle non reconnu (sans préfixe)',
  match: '',
  queryPrefix: '',
  documentPrefix: '',
};

export function familyForFile(fileName: string): ModelFamily {
  const lower = fileName.toLowerCase();
  // Qwen3 et Gemma avant e5 : « e5 » est un morceau trop court, testé en dernier.
  const ordered = [...MODEL_FAMILIES].sort((a, b) => b.match.length - a.match.length);
  return ordered.find((f) => lower.includes(f.match)) ?? UNKNOWN_FAMILY;
}

// ——— Lot 3 : recherche par le sens et notes liées ———

/**
 * Modèle d'embeddings retenu au lot 0 (rapport, section 4). Seul ce fichier est accepté :
 * l'empreinte SHA-256 est le contrôle décisif ; la taille sert de premier tri rapide (calculer
 * l'empreinte de 313 Mo prend quelques secondes). Le S21 affiche 329 Mo (relevé au lot 3).
 */
export const EMBEDDING_MODEL = {
  /** Identifiant rangé avec chaque vecteur : changer de modèle fait tout recalculer. */
  id: 'embeddinggemma-300m-qat-q8_0',
  label: 'EmbeddingGemma 300M',
  fileName: 'embeddinggemma-300m-qat-Q8_0.gguf',
  sha256: '6fa0c02a9c302be6f977521d399b4de3a46310a4f2621ee0063747881b673f67',
  minBytes: 328_000_000,
  maxBytes: 331_000_000,
  /** Taille des vecteurs de ce modèle. */
  dimension: 768,
  /** Famille (préfixes) : voir MODEL_FAMILIES. */
  familyId: 'embeddinggemma',
} as const;

/** Place libre à garder sur le téléphone en plus du modèle, à l'import. */
export const MODEL_IMPORT_MARGIN_BYTES = 200 * 1024 * 1024;

/** Fichier (à côté des modèles) qui garde le résultat de la vérification, pour ne pas la refaire à chaque ouverture. */
export const EMBEDDING_MODEL_RECORD = 'embedding-model.json';

/**
 * Texte d'une note donné au modèle. Le moteur lit au plus EMBEDDING_ENGINE.contextTokens jetons
 * (512, soit environ 400 mots) : au-delà, la fin de la note n'est pas prise en compte.
 */
export const NOTE_TEXT = {
  /** Coupure en caractères, avant le moteur (en français, environ 3 caractères par jeton). */
  maxChars: 1500,
} as const;

/** Calcul des vecteurs (à l'enregistrement et en rattrapage). */
export const INDEXING = {
  /** Notes calculées d'affilée avant une pause. */
  batchSize: 5,
  /** Pause entre deux petits lots, pour laisser l'app fluide (ms). */
  pauseMs: 250,
  /** Attente après un changement avant de calculer (plusieurs enregistrements rapprochés = un seul calcul) (ms). */
  debounceMs: 1500,
  /** Le modèle est libéré après ce temps sans rien à calculer (ms). */
  releaseAfterMs: 60_000,
} as const;

/** Niveaux du seuil de proximité, au choix dans l'écran du modèle. */
export type ProximityLevel = 'large' | 'normal' | 'strict';
export const PROXIMITY_LEVELS: ProximityLevel[] = ['large', 'normal', 'strict'];
export const DEFAULT_PROXIMITY_LEVEL: ProximityLevel = 'normal';

/**
 * Seuils de proximité (cosinus, de -1 à 1) en dessous desquels une note n'est pas montrée.
 * Calés au lot 3 sur le S21 : 0,35 et 0,45 donnaient des notes sans rapport, 0,55 des liens justes.
 * 0,55 devient donc la valeur « Normale ».
 */
export const PROXIMITY_THRESHOLDS: Record<ProximityLevel, number> = {
  large: 0.5,
  normal: 0.55,
  strict: 0.62,
};

/** Bloc « Notes liées » sous une note. */
export const RELATED = {
  maxNotes: 5,
} as const;

/** Recherche par le sens (onglet Recherche). */
export const SEMANTIC_SEARCH = {
  maxResults: 10,
  /** Nombre de caractères avant de lancer la recherche par le sens. */
  minChars: 3,
  /** Pause de frappe avant de calculer le vecteur de la recherche (ms). */
  typingPauseMs: 500,
} as const;

// ——— Lot 4 : modèle de rédaction (insights) ———

/**
 * Modèle de rédaction retenu au lot 4 (mesuré sur le Pixel 11) : Luth-LFM2 1.2B, une
 * version de LFM2 1.2B affinée pour le français, quantification Q4_K_M. Seul ce fichier est accepté
 * (taille, puis empreinte SHA-256).
 */
export const WRITER_MODEL = {
  /** Identifiant rangé avec chaque insight : changer de modèle invalide les anciens. */
  id: 'luth-lfm2-1.2b-q4_k_m',
  label: 'Luth-LFM2 1.2B',
  fileName: 'Luth-LFM2-1.2B.Q4_K_M.gguf',
  sha256: '9ca9c9a4f53ec05855434061a65f541e1336a47fa7fdc38a2215b6a6e4e7d18d',
  sizeBytes: 730_895_296,
} as const;

/**
 * Modèle comparé à Luth au banc d'essai seulement (jamais utilisé par les écrans) : Gemma 4 E2B, environ
 * 3 Go. Le nom du fichier est contrôlé à l'import ; l'empreinte dit si c'est une version connue.
 */
export const COMPARED_MODEL = {
  label: 'Gemma 4 E2B',
  namePattern: /gemma-?4.*e2b.*\.gguf$/i,
  /** Environ 2 à 5,5 Go : écarte le fichier d'images (mmproj, 1 Go) et les autres tailles. */
  minBytes: 2_000_000_000,
  maxBytes: 5_500_000_000,
  known: [
    { name: 'Q4_K_M (unsloth)', sha256: '740185b21d22ceb83a11c3aa62ad5842ef32c70f6096d756bbee85a1e4ec34b8' },
    { name: 'Q4_0 QAT (Google)', sha256: 'fa401b55b07ee70a54c6dae3903c783a6e65064312529ea57175cb5f8dec6634' },
  ],
} as const;

/** Fichier (à côté des modèles) qui garde le résultat de la vérification du modèle de rédaction. */
export const WRITER_MODEL_RECORD = 'writer-model.json';

/** Paramètres du moteur llama.rn pour la rédaction. */
export const WRITER_ENGINE = {
  /** Contexte (consigne + extraits + réponse), en jetons : environ 3 000 mots. */
  contextTokens: 4096,
  batchTokens: 512,
  threads: 4,
  gpuLayers: 0,
  /** Peu de fantaisie : le modèle doit s'en tenir aux extraits. */
  temperature: 0.2,
  /** Longueur maximale d'une réponse, en jetons. */
  maxAnswerTokens: 200,
  /** Le modèle est libéré après ce temps sans rien à rédiger (ms). */
  releaseAfterMs: 30_000,
} as const;

/** Ce que l'app donne au modèle et ce qu'elle accepte en retour (le « gardien », CLAUDE.md). */
export const INSIGHTS = {
  /** Extraits donnés au modèle pour une question (3 à 5 selon les règles de l'IA). */
  maxExcerpts: 4,
  /** Longueur d'un extrait, en caractères. */
  excerptChars: 700,
  /** Longueur de la note donnée pour un résumé ou des tags, en caractères. */
  noteChars: 2500,
  /** Résumé : longueur acceptée. Au-delà, il est coupé à la dernière phrase entière ; trop court = refusé. */
  summaryMinChars: 20,
  summaryMaxChars: 320,
  /** Tags proposés : nombre maximal et longueur maximale (celle des tags de l'app). */
  maxTags: 3,
  /** Réponse à une question : longueur maximale acceptée. */
  answerMaxChars: 450,
  /** Nouvelles tentatives quand le gardien refuse la réponse du modèle. */
  retries: 1,
  /** Phrase recopiée d'un extrait (réponse à une question) : longueur minimale en caractères. */
  quoteMinChars: 3,
  /** Nombre de phrases trouvées au-delà duquel on arrête de chercher dans les autres notes. */
  maxQuotes: 2,
} as const;

/** Questions sur ses notes : découpage en passages et choix des plus proches. */
export const PASSAGES = {
  /** À augmenter si le découpage change : toutes les notes sont alors relues. */
  splitVersion: 1,
  /** Longueur maximale d'un passage, en caractères (il tient en entier dans la consigne du modèle). */
  maxChars: 600,
  /** Deux petits paragraphes voisins sont réunis jusqu'à cette longueur. */
  joinChars: 350,
  /** Passages montrés pour une question, et au plus par note. */
  maxShown: 4,
  maxPerNote: 2,
  /** Un passage est montré s'il contient assez des mots de la question (de 0 à 1)… */
  minWords: 0.5,
  /** …ou s'il est assez proche par le sens (cosinus), un peu moins s'il contient aussi un des mots. */
  minSense: 0.5,
  minSenseWithWords: 0.42,
  /** Un mot de la question ne suffit pas si le sens est vraiment éloigné. */
  minSenseForWords: 0.3,
  /** Poids des mots par rapport au sens, et note de sens supposée quand le vecteur n'est pas calculé. */
  wordsWeight: 0.3,
  unknownSense: 0.35,
  /**
   * Phrase mise en avant dans les passages trouvés : assez proche de la question, et nettement plus que
   * la suivante (dans une liste où tout se vaut, aucune ligne n'est mise en avant).
   */
  lineMinSense: 0.5,
  /** Au-delà, la recherche par le sens est abandonnée pour cette question (ms). */
  senseTimeoutMs: 20_000,
  lineMargin: 0.03,
  maxLines: 24,
  /** Un passage nettement moins bon que le premier n'est pas montré. */
  maxGap: 0.25,
} as const;

/** Bilan de la semaine : calculé par l'app, sans modèle de rédaction. */
export const REVIEW = {
  /** « Cette semaine » : les notes écrites ou modifiées depuis tant de jours. */
  recentDays: 7,
  /** « Ça fait écho » : l'ancienne note n'a pas bougé depuis tant de jours… */
  echoOldDays: 14,
  /** …et elle est au moins aussi proche (cosinus) : le seuil « Normale » des notes liées. */
  echoMinSense: 0.55,
  maxEchoes: 3,
  /** « Resté ouvert » : cases non cochées et questions des notes intactes depuis tant de jours. */
  openDays: 14,
  maxOpen: 5,
  maxOpenPerNote: 2,
  /** En dessous, une ligne terminée par « ? » n'est pas considérée comme une question. */
  minQuestionChars: 12,
  /** « À redécouvrir » : une note intacte depuis tant de jours. */
  rediscoverDays: 30,
} as const;
