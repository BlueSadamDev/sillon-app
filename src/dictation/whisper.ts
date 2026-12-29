// Transcription par un modèle Whisper local : chargé à la demande, libéré après usage. Rien ne sort du
// téléphone, et le fichier son est effacé par celui qui l'a demandé.
import { DICTATION } from './settings';

// Les types livrés avec whisper.rn 0.7.4 ne passent pas la vérification du projet (erreur dans ses
// sources) : on décrit ici la petite partie utilisée.
export type WhisperContext = {
  transcribe(path: string, options: { language: string; maxThreads: number }): { promise: Promise<{ result: string }> };
  release(): Promise<void>;
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { initWhisper } = require('whisper.rn/index') as {
  initWhisper(options: { filePath: string }): Promise<WhisperContext>;
};

export type Transcript = { text: string; ms: number };

export async function loadWhisper(uri: string): Promise<{ context: WhisperContext; loadMs: number }> {
  const start = Date.now();
  const context = await initWhisper({ filePath: uri });
  return { context, loadMs: Date.now() - start };
}

export async function transcribe(context: WhisperContext, wavUri: string): Promise<Transcript> {
  const start = Date.now();
  const { promise } = context.transcribe(wavUri, { language: DICTATION.language, maxThreads: DICTATION.threads });
  const { result } = await promise;
  return { text: result.trim(), ms: Date.now() - start };
}
