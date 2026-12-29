// Garde le bilan de la semaine sur le téléphone (hors des notes et de la sauvegarde) : calculé à la
// première ouverture à partir du dimanche, puis relu tel quel toute la semaine.
import type { NotesRepo } from '@/db/notesRepo';
import type { VectorsRepo } from '@/db/vectorsRepo';

import { buildReview, isEmptyReview, type Review, stillTrue, weekKey } from './review';
import { EMBEDDING_MODEL } from './settings';

const KEY = 'weekly-review';

export type Loaded = {
  review: Review;
  /** « Ça fait écho » : sans le modèle de sens, ou avant la fin de la relecture, rien à rapprocher. */
  sense: 'ok' | 'absent' | 'reading';
};

type Saved = Review & { sense: boolean };

function parse(text: string | null): Saved | null {
  try {
    const r = JSON.parse(text ?? 'null') as Saved | null;
    return r && typeof r.week === 'string' && Array.isArray(r.echoes) && Array.isArray(r.open) ? r : null;
  } catch {
    return null;
  }
}

export async function loadReview(
  notes: Pick<NotesRepo, 'exportAll'>,
  vectors: Pick<VectorsRepo, 'all' | 'progress' | 'localSetting' | 'setLocalSetting'>,
  hasSenseModel: boolean,
  now: number,
  redo = false,
): Promise<Loaded> {
  const all = await notes.exportAll();
  let sense: Loaded['sense'] = 'absent';
  if (hasSenseModel) {
    const p = await vectors.progress(EMBEDDING_MODEL.id);
    sense = p.done >= p.total ? 'ok' : 'reading';
  }
  const saved = redo ? null : parse(await vectors.localSetting(KEY));
  // Un bilan calculé sans le sens est refait dès que le sens est disponible.
  if (saved && saved.week === weekKey(now) && (saved.sense || sense !== 'ok')) {
    return { review: stillTrue(saved, all), sense };
  }
  const rows = sense === 'ok' ? await vectors.all(EMBEDDING_MODEL.id) : [];
  const review = buildReview(all, new Map(rows.map((r) => [r.id, r.vector])), now);
  // Un bilan vide n'est pas gardé : il sera recalculé à la prochaine ouverture.
  await vectors.setLocalSetting(KEY, isEmptyReview(review) ? '' : JSON.stringify({ ...review, sense: sense === 'ok' }));
  return { review, sense };
}
