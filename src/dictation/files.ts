// Petites règles sur les fichiers de la dictée (calculs purs).

/**
 * expo-audio donne « file:/data/… » (une seule barre) ; whisper.rn ne sait retirer que « file:// ».
 * On remet toujours la forme complète « file:///data/… ».
 */
export function localUri(uri: string): string {
  return uri.replace(/^file:\/*/, 'file:///');
}

/** Les modèles « .en » (ggml-small.en-…) ne comprennent que l'anglais. */
export function isEnglishOnly(fileName: string): boolean {
  return /\.en[-.]/.test(fileName.toLowerCase());
}

/** Message lisible d'une erreur, même quand la bibliothèque renvoie un simple objet. */
export function reason(e: unknown): string {
  if (e instanceof Error) return `${e.name}: ${e.message}`.slice(0, 300);
  if (typeof e === 'object' && e !== null) {
    const { message } = e as { message?: unknown };
    return (typeof message === 'string' ? message : JSON.stringify(e)).slice(0, 300);
  }
  return String(e).slice(0, 300);
}
