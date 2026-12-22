// Découpage d'une note en passages (lot 4, questions) et recherche des passages proches d'une question,
// par les mots et par le sens. Calculs purs : ni modèle, ni base, ni interface.
import { normalize, plainText } from '@/notes/search';

import { documentText } from './noteText';
import { PASSAGES } from './settings';
import { cosine } from './similarity';

export type Passage = {
  /** Place du passage dans la note (0, 1, 2…). */
  index: number;
  /** Titre de partie sous lequel se trouve le passage (Markdown « ## »), ou ''. */
  heading: string;
  /** Texte tel qu'il est dans la note, en Markdown. */
  text: string;
};

type Block = { heading: string; text: string };

const HEADING = /^\s{0,3}#{1,6}\s+(.*?)\s*#*$/;
const LIST_ITEM = /^\s*(?:[-*+•]|\d+[.)])\s+/;

/** Coupe un bloc trop long entre deux lignes, sinon entre deux phrases, sinon entre deux mots. */
function cutBlock(text: string, max: number): string[] {
  if (text.length <= max) return [text];
  for (const separator of [/\n/, /(?<=[.!?…])\s+/, /\s+/]) {
    const pieces = text.split(separator);
    if (pieces.length < 2) continue;
    const glue = separator.source === '\\n' ? '\n' : ' ';
    const out: string[] = [];
    let current = '';
    for (const piece of pieces) {
      if (current !== '' && current.length + glue.length + piece.length > max) {
        out.push(current);
        current = piece;
      } else current = current === '' ? piece : current + glue + piece;
    }
    if (current !== '') out.push(current);
    return out.flatMap((p) => (p.length < text.length ? cutBlock(p, max) : [p]));
  }
  return Array.from({ length: Math.ceil(text.length / max) }, (_, i) => text.slice(i * max, (i + 1) * max));
}

/** Paragraphes et listes de la note, chacun avec le titre de sa partie. */
function blocksOf(body: string): Block[] {
  const blocks: Block[] = [];
  let heading = '';
  let used = true;
  let lines: string[] = [];
  const flush = () => {
    const text = lines.join('\n').trim();
    if (text !== '') {
      blocks.push({ heading, text });
      used = true;
    }
    lines = [];
  };
  /** Un titre sans rien en dessous est gardé comme texte : toute la note doit être lue. */
  const closeHeading = () => {
    flush();
    if (!used && heading !== '') blocks.push({ heading: '', text: heading });
  };
  for (const line of body.replace(/\r\n?/g, '\n').split('\n')) {
    const title = HEADING.exec(line);
    if (title) {
      closeHeading();
      heading = plainText(title[1]).trim();
      used = false;
    } else if (line.trim() === '') flush();
    else lines.push(line.trimEnd());
  }
  closeHeading();
  return blocks;
}

const endsWithListItem = (text: string) => LIST_ITEM.test(text.slice(text.lastIndexOf('\n') + 1));

/**
 * Découpe toute la note, jusqu'à la fin. Les petits blocs voisins d'une même partie sont réunis (une
 * liste reste avec sa phrase d'introduction et ses lignes espacées) ; un bloc trop long est coupé.
 */
export function splitPassages(body: string): Passage[] {
  const out: Block[] = [];
  for (const block of blocksOf(body)) {
    const last = out[out.length - 1];
    if (last && last.heading === block.heading) {
      const list = LIST_ITEM.test(block.text) && (endsWithListItem(last.text) || /:\s*$/.test(last.text));
      const room = list ? PASSAGES.maxChars : PASSAGES.joinChars;
      if (last.text.length + 1 + block.text.length <= room) {
        last.text += `\n${block.text}`;
        continue;
      }
    }
    for (const text of cutBlock(block.text, PASSAGES.maxChars)) out.push({ heading: block.heading, text });
  }
  return out.map((b, index) => ({ index, ...b }));
}

/** Passages d'une note ; une note qui n'a qu'un titre reste trouvable par ce titre. */
export function notePassages(note: { title: string; body: string }): Passage[] {
  const list = splitPassages(note.body);
  if (list.length > 0) return list;
  return note.title.trim() === '' ? [] : [{ index: 0, heading: '', text: note.title.trim() }];
}

/** Texte donné au modèle de sens : le passage (ou une de ses lignes), précédé des titres qui le situent. */
export function passageText(where: { title: string; heading: string }, text: string): string {
  const title = [where.title.trim(), where.heading].filter(Boolean).join(' – ');
  return documentText({ title, body: text });
}

export function passageTexts(note: { title: string; body: string }): string[] {
  return notePassages(note).map((p) => passageText({ title: note.title, heading: p.heading }, p.text));
}

/** Les vecteurs rangés à la suite, séparés passage par passage. */
export function splitVectors(joined: Float32Array, dimension: number): Float32Array[] {
  return Array.from({ length: Math.floor(joined.length / dimension) }, (_, i) =>
    joined.subarray(i * dimension, (i + 1) * dimension),
  );
}

// ——— Mots de la question ———

/** Mots sans contenu, et tournures de question, qui ne disent rien du sujet cherché. */
const STOP_WORDS = new Set(
  (
    'a ai aie ait as au aux avec avez avoir avons ce ceci cela ces cet cette comme comment combien c d dans de des ' +
    'dois doit donc du elle elles en encore es est et etait ete etre eu eux faire fais fait faut il ils j je l la le ' +
    'les leur leurs lequel laquelle lesquels lesquelles lui m ma mais me mes meme moi mon n ne ni nos notre note ' +
    'notes nous on ont ou par parle parler pas peu peut peux plus pour pourquoi pouvoir qu quand que quel quelle ' +
    'quelles quels quelque quelques qui quoi s sa sans se ses si son sont sous sur t ta te tes toi ton tous tout ' +
    'toute toutes tres tu un une va vais veut veux vos votre vous y choisir conseiller recommander dire dit trouver ' +
    'prendre mettre donner liste lister rappelle rappeler'
  ).split(' '),
);

/** Forme simple d'un mot : sans accent, sans marque du pluriel (« vins » = « vin »). */
function stem(word: string): string {
  if (word.length > 4 && word.endsWith('aux')) return `${word.slice(0, -3)}al`;
  return word.length > 3 ? word.replace(/[sx]$/, '') : word;
}

function wordsOf(text: string): string[] {
  return normalize(text).match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function questionWords(question: string): string[] {
  return [...new Set(wordsOf(question).filter((w) => !STOP_WORDS.has(w)).map(stem))];
}

/** « courir » et « course » restent différents, mais « tomate » reconnaît « tomates » et « entraine » « entrainement ». */
function sameWord(asked: string, written: string): boolean {
  return asked === written || (asked.length >= 5 && written.startsWith(asked));
}

// ——— Classement ———

export type SearchNote = { id: string; title: string; body: string };
/** Vecteurs des passages d'une note, dans l'ordre de splitPassages. */
export type PassageVectors = Map<string, ArrayLike<number>[]>;
export type Found = Passage & { noteId: string; title: string; score: number };

/**
 * Les passages les plus proches d'une question. Chaque passage reçoit une note de sens (cosinus, si son
 * vecteur est calculé) et une note de mots (part des mots de la question présents, les mots rares
 * comptant plus). Sans modèle de sens, la recherche par les mots marche seule.
 */
export function findPassages(
  question: string,
  notes: SearchNote[],
  queryVector: ArrayLike<number> | null = null,
  vectors: PassageVectors = new Map(),
): Found[] {
  const asked = questionWords(question);
  const all = notes.flatMap((n) => {
    const list = notePassages(n);
    const own = vectors.get(n.id);
    const titleWords = wordsOf(n.title).map(stem);
    return list.map((p) => {
      const written = [...new Set([...titleWords, ...wordsOf(`${p.heading} ${p.text}`).map(stem)])];
      return {
        passage: { ...p, noteId: n.id, title: n.title },
        has: asked.map((a) => written.some((w) => sameWord(a, w))),
        // Un nombre de vecteurs différent du nombre de passages : calcul d'une autre version du texte.
        vector: own?.length === list.length ? own[p.index] : undefined,
      };
    });
  });
  // Un mot qui n'est dans aucune note compte pour moitié : il ne doit pas écraser ceux qui y sont.
  const weights = asked.map((_, i) => {
    const seen = all.filter((p) => p.has[i]).length;
    return Math.log(1 + all.length / (1 + seen)) * (seen === 0 ? 0.5 : 1);
  });
  const total = weights.reduce((a, b) => a + b, 0);

  const ranked: Found[] = [];
  for (const { passage, has, vector } of all) {
    const words = total === 0 ? 0 : weights.reduce((sum, w, i) => sum + (has[i] ? w : 0), 0) / total;
    const sense = queryVector && vector && vector.length === queryVector.length ? cosine(queryVector, vector) : null;
    const close =
      (words >= PASSAGES.minWords && (sense === null || sense >= PASSAGES.minSenseForWords)) ||
      (sense !== null && (sense >= PASSAGES.minSense || (words > 0 && sense >= PASSAGES.minSenseWithWords)));
    if (close) ranked.push({ ...passage, score: (sense ?? PASSAGES.unknownSense) + PASSAGES.wordsWeight * words });
  }
  ranked.sort((a, b) => b.score - a.score || a.noteId.localeCompare(b.noteId) || a.index - b.index);

  const perNote = new Map<string, number>();
  return ranked
    .filter((p) => {
      if (p.score < ranked[0].score - PASSAGES.maxGap) return false;
      const n = perNote.get(p.noteId) ?? 0;
      perNote.set(p.noteId, n + 1);
      return n < PASSAGES.maxPerNote;
    })
    .slice(0, PASSAGES.maxShown);
}
