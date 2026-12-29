// Modèle de rédaction SIMULÉ pour les tests (jamais utilisé par l'app) : il répond avec les textes
// qu'on lui prépare, dans l'ordre, et note ce qu'on lui a demandé.
import type { ChatMessage } from '../writer';
import type { WriterBackend } from '../writerEngine';

export function fakeBackend(replies: string[]) {
  const asked: ChatMessage[][] = [];
  const events: string[] = [];
  let i = 0;
  const backend: WriterBackend<{ n: number }> = {
    async load() {
      events.push('load');
      return { n: 1 };
    },
    async generate(_w, messages) {
      asked.push(messages);
      return { text: replies[Math.min(i++, replies.length - 1)] };
    },
    async release() {
      events.push('release');
    },
  };
  return { backend, asked, events };
}
