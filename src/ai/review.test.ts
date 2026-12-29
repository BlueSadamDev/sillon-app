// Bilan de la semaine, sur des notes fictives et des vecteurs choisis à la main.
import { createNotesRepo } from '@/db/notesRepo';
import { migrate } from '@/db/schema';
import { memoryDb } from '@/db/testing/nodeDb';
import { createVectorsRepo } from '@/db/vectorsRepo';
import type { Note } from '@/notes/types';

import { buildReview, headline, openLines, openText, stillTrue, weekKey } from './review';
import { loadReview } from './reviewStore';
import { EMBEDDING_MODEL, REVIEW } from './settings';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 11, 30, 10).getTime(); // mercredi 30 décembre 2026

const note = (id: string, days: number, body = `Note ${id}.`, more: Partial<Note> = {}): Note => ({
  id,
  title: id,
  body,
  parentId: null,
  pinned: false,
  createdAt: NOW - days * DAY,
  updatedAt: NOW - days * DAY,
  deletedAt: null,
  archivedAt: null,
  authorId: null,
  deviceId: null,
  summary: null,
  ...more,
});

describe('semaine du bilan', () => {
  it('commence le dimanche, y compris à cheval sur deux années', () => {
    expect(weekKey(NOW)).toBe('2026-12-27');
    expect(weekKey(new Date(2026, 11, 27, 0, 1).getTime())).toBe('2026-12-27');
    expect(weekKey(new Date(2027, 0, 2, 23).getTime())).toBe('2026-12-27');
    expect(weekKey(new Date(2027, 0, 3, 8).getTime())).toBe('2027-01-03');
  });
});

describe('resté ouvert', () => {
  it('relève les cases non cochées et les questions, pas le code ni les cases faites', () => {
    const body = '- [ ] Acheter des filtres\n- [x] Fait ?\nQuelle hotte choisir ?\nQuoi ?\n```\n- [ ] exemple\n```';
    expect(openLines(body)).toEqual([
      { line: '- [ ] Acheter des filtres', kind: 'task' },
      { line: 'Quelle hotte choisir ?', kind: 'question' },
    ]);
  });
  it('affiche la ligne sans ses signes Markdown', () => {
    expect(openText('- [ ] Acheter des **filtres**')).toBe('Acheter des filtres');
    expect(openText('2. [ ] Appeler la mairie')).toBe('Appeler la mairie');
  });
  it('attend deux semaines, et limite par note et au total', () => {
    const tasks = '- [ ] un\n- [ ] deux\n- [ ] trois';
    const notes = [note('neuve', 3, tasks), ...[20, 21, 22, 23].map((d) => note(`vieille${d}`, d, tasks))];
    const { open } = buildReview(notes, new Map(), NOW);
    expect(open).toHaveLength(REVIEW.maxOpen);
    expect(open.map((o) => o.noteId)).toEqual(['vieille20', 'vieille20', 'vieille21', 'vieille21', 'vieille22']);
  });
});

describe('ça fait écho et à redécouvrir', () => {
  const vectors = new Map([
    ['vin-neuf', [1, 0, 0]],
    ['vin-ancien', [0.9, 0.1, 0]],
    ['jardin-ancien', [0, 1, 0]],
    ['vin-recent', [1, 0, 0]],
  ]);
  const notes = [note('vin-neuf', 2), note('vin-ancien', 60), note('jardin-ancien', 60), note('vin-recent', 10)];

  it('rapproche une note de la semaine d’une ancienne note proche seulement', () => {
    const r = buildReview(notes, vectors, NOW);
    expect(r.echoes).toEqual([{ recentId: 'vin-neuf', oldId: 'vin-ancien' }]);
    expect(r.rediscover).toBe('jardin-ancien');
  });
  it('ne ramène ni les archives ni la corbeille', () => {
    const hidden = [
      note('vin-neuf', 2),
      note('vin-ancien', 60, '- [ ] un', { archivedAt: NOW }),
      note('jardin-ancien', 60, '- [ ] un', { deletedAt: NOW }),
    ];
    expect(buildReview(hidden, vectors, NOW)).toMatchObject({ echoes: [], open: [], rediscover: null });
  });
  it('garde la même note à redécouvrir toute la semaine', () => {
    const many = Array.from({ length: 8 }, (_, i) => note(`n${i}`, 40));
    expect(buildReview(many, new Map(), NOW).rediscover).toBe(buildReview([...many].reverse(), new Map(), NOW + DAY).rediscover);
  });
  it('retire ce qui n’est plus vrai : case cochée, note supprimée', () => {
    const before = [note('a', 20, '- [ ] filtres'), note('b', 40)];
    const r = buildReview(before, new Map(), NOW);
    const after = [note('a', 0, '- [x] filtres'), note('b', 40, 'Note b.', { deletedAt: NOW })];
    expect(stillTrue(r, after)).toMatchObject({ open: [], rediscover: null });
  });
});

describe('carte de l’accueil', () => {
  const r = { week: '2026-12-27', echoes: [], open: [], rediscover: null };
  it('annonce un écho avant le reste, et rien si le bilan est vide', () => {
    expect(headline(r)).toBeNull();
    expect(headline({ ...r, rediscover: 'a' })).toEqual({ kind: 'rediscover', noteId: 'a' });
    const open = [{ noteId: 'b', line: '- [ ] un', kind: 'task' as const }];
    expect(headline({ ...r, open, rediscover: 'a' })).toEqual({ kind: 'open', count: 1 });
    expect(headline({ ...r, open, echoes: [{ recentId: 'c', oldId: 'd' }] })).toMatchObject({ kind: 'echo' });
  });
});

describe('bilan gardé sur le téléphone', () => {
  async function phone() {
    const db = memoryDb();
    await migrate(db);
    let clock = NOW - 40 * DAY;
    let n = 0;
    const notes = createNotesRepo(db, { now: () => clock, newId: () => `id-${++n}` });
    const vectors = createVectorsRepo(db, { now: () => clock });
    return { notes, vectors, setClock: (t: number) => (clock = t) };
  }

  it('reste le même toute la semaine, puis change le dimanche suivant ou sur demande', async () => {
    const p = await phone();
    await p.notes.create({ title: 'Courses', body: '- [ ] filtres' });
    const first = await loadReview(p.notes, p.vectors, false, NOW);
    expect(first.review.open).toHaveLength(1);
    expect(first.sense).toBe('absent');
    p.setClock(NOW - 30 * DAY);
    await p.notes.create({ title: 'Jardin', body: '- [ ] semer' });
    expect((await loadReview(p.notes, p.vectors, false, NOW + DAY)).review.open).toHaveLength(1);
    expect((await loadReview(p.notes, p.vectors, false, NOW + DAY, true)).review.open).toHaveLength(2);
    expect((await loadReview(p.notes, p.vectors, false, NOW + 5 * DAY)).review.week).toBe('2027-01-03');
  });

  it('est refait quand la relecture par le sens se termine', async () => {
    const p = await phone();
    const old = await p.notes.create({ title: 'Vin', body: '- [ ] acheter' });
    p.setClock(NOW - DAY);
    const recent = await p.notes.create({ title: 'Cave', body: 'Ranger la cave.' });
    expect((await loadReview(p.notes, p.vectors, true, NOW)).sense).toBe('reading');
    for (const x of [old, recent]) {
      await p.vectors.save(x.id, { modelId: EMBEDDING_MODEL.id, textHash: 'h', sourceUpdatedAt: x.updatedAt, vector: [1, 0] });
    }
    const after = await loadReview(p.notes, p.vectors, true, NOW);
    expect(after.sense).toBe('ok');
    expect(after.review.echoes).toEqual([{ recentId: recent.id, oldId: old.id }]);
  });

  it('s’efface avec les données du téléphone', async () => {
    const p = await phone();
    await p.notes.create({ title: 'Courses', body: '- [ ] filtres' });
    await loadReview(p.notes, p.vectors, false, NOW);
    await p.notes.wipe();
    expect(await p.vectors.localSetting('weekly-review')).toBeNull();
  });
});
