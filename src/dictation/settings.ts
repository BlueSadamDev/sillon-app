// Réglages de la dictée vocale (lot 6). Banc d'essai : les modèles ne sont pas encore choisis.

export const DICTATION = {
  /** Fichiers de modèle Whisper (format ggml). */
  modelExtension: '.bin',
  language: 'fr',
  threads: 4,
  /** Format attendu par Whisper : 16 000 mesures par seconde, un seul canal. */
  sampleRate: 16_000,
  channels: 1,
  /** Une dictée plus longue est arrêtée d'elle-même (ms). */
  maxRecordingMs: 60_000,
} as const;
