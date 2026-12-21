// Modèle de rédaction du lot 4 : import manuel (sélecteur de fichiers d'Android), vérification de la
// taille et de l'empreinte SHA-256, copie dans l'espace privé de l'app, suppression.
// L'app ne télécharge jamais rien.
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';

import { checkWriterCandidate, checkWriterDigest, isInstalledWriterValid, type ModelRefusal, parseRecord } from './modelCheck';
import { MODEL_IMPORT_MARGIN_BYTES, MODELS_DIR, WRITER_MODEL, WRITER_MODEL_RECORD } from './settings';

export type InstalledWriter = { uri: string; sizeBytes: number };

export type WriterImport =
  | { kind: 'canceled' }
  | { kind: 'installed'; model: InstalledWriter }
  | { kind: 'refused'; reason: ModelRefusal };

function modelsDir(): Directory {
  const dir = new Directory(Paths.document, MODELS_DIR);
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

const modelFile = () => new File(modelsDir(), WRITER_MODEL.fileName);
const recordFile = () => new File(modelsDir(), WRITER_MODEL_RECORD);

function deleteQuietly(file: File): void {
  try {
    if (file.exists) file.delete();
  } catch {
    // copie temporaire : le cache est vidé par Android
  }
}

async function writeRecord(sizeBytes: number): Promise<void> {
  const record = recordFile();
  record.create({ overwrite: true });
  await record.write(JSON.stringify({ modelId: WRITER_MODEL.id, sha256: WRITER_MODEL.sha256, sizeBytes }));
}

/** Le modèle vérifié, s'il est installé (sans recalculer l'empreinte). */
export function installedWriter(): InstalledWriter | null {
  try {
    const file = modelFile();
    const record = recordFile();
    const size = file.exists ? (file.size ?? null) : null;
    const saved = record.exists ? parseRecord(record.textSync()) : null;
    return isInstalledWriterValid(saved, size) ? { uri: file.uri, sizeBytes: size! } : null;
  } catch {
    return null;
  }
}

/**
 * Fichier déjà copié avec le bon nom (par le banc d'essai du lot 4) mais jamais vérifié : calcule son
 * empreinte une fois et, si elle est bonne, le déclare installé.
 */
export async function adoptExistingWriter(): Promise<InstalledWriter | null> {
  const known = installedWriter();
  if (known) return known;
  try {
    const file = modelFile();
    if (!file.exists || checkWriterCandidate({ name: file.name, sizeBytes: file.size ?? 0 })) return null;
    if (checkWriterDigest(await file.digest('SHA-256'))) return null;
    await writeRecord(file.size ?? WRITER_MODEL.sizeBytes);
    return installedWriter();
  } catch {
    return null;
  }
}

/** Ouvre le sélecteur de fichiers, vérifie le fichier choisi et l'installe. */
export async function importWriterModel(): Promise<WriterImport> {
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', multiple: false, copyToCacheDirectory: true });
  if (picked.canceled || picked.assets.length === 0) return { kind: 'canceled' };
  const asset = picked.assets[0];
  const temp = new File(asset.uri);
  const refuse = (reason: ModelRefusal): WriterImport => {
    deleteQuietly(temp);
    return { kind: 'refused', reason };
  };
  try {
    const size = temp.size ?? asset.size ?? 0;
    const early = checkWriterCandidate({ name: asset.name, sizeBytes: size });
    if (early) return refuse(early);
    let free: number | null = null;
    try {
      free = Paths.availableDiskSpace;
    } catch {
      free = null;
    }
    if (free !== null && free < size + MODEL_IMPORT_MARGIN_BYTES) return refuse('no-space');
    const wrong = checkWriterDigest(await temp.digest('SHA-256'));
    if (wrong) return refuse(wrong);
    const target = modelFile();
    deleteQuietly(recordFile());
    deleteQuietly(target);
    await temp.move(target);
    const finalSize = target.size ?? size;
    await writeRecord(finalSize);
    return { kind: 'installed', model: { uri: target.uri, sizeBytes: finalSize } };
  } catch {
    return refuse('unreadable');
  }
}

/** Supprime le modèle du téléphone. */
export function deleteWriterModel(): void {
  deleteQuietly(recordFile());
  deleteQuietly(modelFile());
}
