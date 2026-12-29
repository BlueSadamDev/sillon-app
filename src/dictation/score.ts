// Qualité d'une transcription : part des mots faux par rapport à la phrase lue. Calcul pur.

/** Mots comparables : sans majuscules ni ponctuation ; l'apostrophe et le trait d'union séparent. */
export function wordsOf(text: string): string[] {
  return text
    .toLocaleLowerCase('fr')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w !== '');
}

/** Nombre de mots à ajouter, retirer ou remplacer pour passer de `heard` à `said`. */
export function wordErrors(said: string, heard: string): { errors: number; words: number } {
  const a = wordsOf(said);
  const b = wordsOf(heard);
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return { errors: row[b.length], words: a.length };
}
