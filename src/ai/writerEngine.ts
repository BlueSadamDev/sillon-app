// Moteur de rédaction du lot 4 : charge le modèle à la demande, fait passer les demandes une par une,
// puis le libère après un temps sans rien à rédiger (CLAUDE.md : « chargé à la demande puis libéré »).
// Les fonctions de llama.rn sont passées en paramètre : les tests utilisent un modèle simulé.
import { WRITER_ENGINE } from './settings';
import { generate, loadWriter, releaseWriter, type ChatMessage, type Generation, type LoadedWriter } from './writer';

export type WriterBackend<W> = {
  load(modelUri: string): Promise<W>;
  generate(w: W, messages: ChatMessage[]): Promise<{ text: string }>;
  release(w: W): Promise<void>;
};

export type WriterEngine = {
  /** Rédige une réponse. Les demandes simultanées passent l'une après l'autre. */
  write(messages: ChatMessage[]): Promise<string>;
  /** Libère le modèle tout de suite (avant de charger l'autre modèle, ou à la suppression du fichier). */
  release(): Promise<void>;
  /** Vrai tant que le modèle occupe la mémoire. */
  isLoaded(): boolean;
};

export function createWriterEngine<W>(
  modelUri: string,
  backend: WriterBackend<W>,
  releaseAfterMs: number = WRITER_ENGINE.releaseAfterMs,
): WriterEngine {
  let loaded: Promise<W> | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  let timer: ReturnType<typeof setTimeout> | null = null;

  async function release(): Promise<void> {
    if (timer) clearTimeout(timer);
    timer = null;
    const current = loaded;
    loaded = null;
    if (current) {
      const w = await current.catch(() => null);
      if (w !== null) await backend.release(w).catch(() => undefined);
    }
  }

  function write(messages: ChatMessage[]): Promise<string> {
    const job = queue.then(async () => {
      if (timer) clearTimeout(timer);
      loaded ??= backend.load(modelUri);
      let w: W;
      try {
        w = await loaded;
      } catch (err) {
        loaded = null;
        throw err;
      }
      try {
        return (await backend.generate(w, messages)).text;
      } finally {
        timer = setTimeout(() => void release(), releaseAfterMs);
      }
    });
    queue = job.catch(() => undefined);
    return job;
  }

  return { write, release, isLoaded: () => loaded !== null };
}

/** Moteur réel (llama.rn). */
export function createLlamaWriterEngine(modelUri: string): WriterEngine {
  return createWriterEngine<LoadedWriter>(modelUri, {
    load: loadWriter,
    generate: (w, messages): Promise<Generation> => generate(w, messages),
    release: (w) => releaseWriter(w),
  });
}
