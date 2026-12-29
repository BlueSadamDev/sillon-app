// Le moteur de rédaction partagé par les écrans (lot 4) : un seul modèle chargé à la fois, à la demande,
// libéré après un temps sans demande ou quand l'écran se ferme.
import { installedWriter } from './writerModel';
import { createLlamaWriterEngine, type WriterEngine } from './writerEngine';

let current: { uri: string; engine: WriterEngine } | null = null;

/** Le moteur, ou null si le modèle de rédaction n'est pas installé. Ne charge rien tant qu'on n'écrit pas. */
export function sharedWriter(): WriterEngine | null {
  const model = installedWriter();
  if (!model) return null;
  if (current?.uri !== model.uri) current = { uri: model.uri, engine: createLlamaWriterEngine(model.uri) };
  return current.engine;
}

/** Libère la mémoire tout de suite. */
export async function releaseSharedWriter(): Promise<void> {
  await current?.engine.release();
}
