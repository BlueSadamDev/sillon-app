// Modèle de rédaction (lot 4) avec llama.rn : tout est local, le moteur reçoit le chemin d'un
// fichier déjà présent sur le téléphone. Chargé à la demande, puis libéré (un seul modèle de
// rédaction à la fois). N'appelle jamais `embedding()` : le défaut de llama.rn 0.12.9 sur la taille
// des vecteurs (rapport du lot 0) ne concerne que ce calcul, réservé au modèle d'embeddings.
import { initLlama, type LlamaContext } from 'llama.rn';

import { WRITER_ENGINE } from './settings';

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

export type LoadedWriter = { ctx: LlamaContext; loadMs: number; description: string };

export type Generation = {
  text: string;
  ms: number;
  promptTokens: number;
  answerTokens: number;
  /** Vitesse de rédaction, en jetons par seconde. */
  tokensPerSecond: number;
  /** Vitesse de lecture de la consigne et des extraits, en jetons par seconde. */
  promptPerSecond: number;
};

export async function loadWriter(modelUri: string): Promise<LoadedWriter> {
  const t0 = Date.now();
  const ctx = await initLlama({
    model: modelUri,
    n_ctx: WRITER_ENGINE.contextTokens,
    n_batch: WRITER_ENGINE.batchTokens,
    n_threads: WRITER_ENGINE.threads,
    n_gpu_layers: WRITER_ENGINE.gpuLayers,
    use_mlock: false,
  });
  return { ctx, loadMs: Date.now() - t0, description: ctx.model?.desc ?? '' };
}

/** Retire un éventuel bloc de réflexion de Gemma 4, même vide. */
export function withoutThinking(text: string): string {
  return text.replace(/<\|channel>[\s\S]*?<channel\|>/g, '').trim();
}

export async function generate(w: LoadedWriter, messages: ChatMessage[], maxTokens: number = WRITER_ENGINE.maxAnswerTokens): Promise<Generation> {
  const t0 = Date.now();
  const res = await w.ctx.completion({
    messages,
    jinja: true,
    // Gemma 4 peut « réfléchir tout haut » avant de répondre : inutile ici, et très lent.
    enable_thinking: false,
    n_predict: maxTokens,
    temperature: WRITER_ENGINE.temperature,
  });
  const tm = res.timings;
  return {
    text: withoutThinking(res.content ?? res.text ?? ''),
    ms: Date.now() - t0,
    promptTokens: tm?.prompt_n ?? 0,
    answerTokens: tm?.predicted_n ?? 0,
    tokensPerSecond: tm?.predicted_per_second ?? 0,
    promptPerSecond: tm?.prompt_per_second ?? 0,
  };
}

export async function releaseWriter(w: LoadedWriter | null): Promise<void> {
  if (w) await w.ctx.release().catch(() => undefined);
}
