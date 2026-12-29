// Questions posées à ses notes : découpage, recherche par les mots et par le sens (modèle simulé),
// parcours complet base → passages → réponse. Notes fictives.
import { createNotesRepo } from '@/db/notesRepo';
import { migrate } from '@/db/schema';
import { memoryDb } from '@/db/testing/nodeDb';
import { createVectorsRepo } from '@/db/vectorsRepo';

import { ASK_NOTES } from './__fixtures__/ask-fr';
import { askNotes, askSteps, bestLine, displayLines, type Step } from './ask';
import { createIndexer } from './indexer';
import { findPassages, passageTexts, questionWords, splitPassages, splitVectors } from './passages';
import { NOTE_TEXT, PASSAGES } from './settings';
import { FAKE_DIMENSION, fakeEngine } from './testing/fakeEngine';

const salon = ASK_NOTES.find((n) => n.id === 'salon')!;
const letters = (text: string) => text.replace(/[\s#]/g, '');

describe('découpage en passages', () => {
  it('garde une liste entière, avec le titre de sa partie, même loin dans la note', () => {
    expect(salon.body.indexOf('Chinon')).toBeGreaterThan(700);
    const list = splitPassages(salon.body).find((p) => p.text.includes('Chinon'))!;
    expect(list.heading).toBe('Vins à retenir');
    expect(list.text.split('\n')).toHaveLength(4);
  });
  it('garde une liste espacée avec sa phrase d’introduction', () => {
    const [p, ...rest] = splitPassages('À racheter :\n\n- Chinon\n\n- Sancerre\n\n- Morgon');
    expect(rest).toEqual([]);
    expect(p.text).toBe('À racheter :\n- Chinon\n- Sancerre\n- Morgon');
  });
  it('lit toute la note, sans rien perdre, en passages assez courts pour le modèle', () => {
    const extra = ['mot '.repeat(900), 'x'.repeat(2000), '# Titre seul\n\n## Autre', '# Fin', ''];
    for (const body of [...ASK_NOTES.map((n) => n.body), ...extra]) {
      const passages = splitPassages(body);
      expect(passages.every((p) => p.text.length <= PASSAGES.maxChars)).toBe(true);
      const read = letters(passages.map((p) => `${p.heading} ${p.text}`).join(' '));
      for (const word of body.split(/\s+/).filter((w) => w.length < 100)) expect(read).toContain(letters(word));
      if (!body.includes('#')) expect(letters(passages.map((p) => p.text).join(''))).toBe(letters(body));
    }
    expect(PASSAGES.maxChars * 2).toBeLessThan(NOTE_TEXT.maxChars);
  });
});

describe('recherche par les mots, sans modèle', () => {
  const ask = (q: string) => findPassages(q, ASK_NOTES);
  it('trouve la liste de vins quelle que soit la forme du mot', () => {
    for (const q of ['Quels vins choisir ?', 'vin', 'Quel VIN prendre ?']) expect(ask(q)[0].text).toContain('Sancerre');
  });
  it('ne retient que les mots utiles de la question', () => {
    expect(questionWords('Quels vins est-ce que je dois choisir ?')).toEqual(['vin']);
  });
  it('ne trouve rien pour une question sans rapport, vide, ou sans mot utile', () => {
    for (const q of ['Quelle est la capitale de l’Australie ?', '', 'Quoi ?']) expect(ask(q)).toEqual([]);
  });
  it('ne confond pas « vin » et « vinaigre »', () => {
    expect(findPassages('Quel vin ?', [{ id: 'a', title: 'Courses', body: 'vinaigre, riz' }])).toEqual([]);
  });
  it('trouve une note qui n’a qu’un titre', () => {
    expect(findPassages('Où est le garage ?', [{ id: 'a', title: 'Garage rue Fictive', body: '' }])[0].noteId).toBe('a');
  });
});

async function phone() {
  const db = memoryDb();
  await migrate(db);
  let clock = 1000;
  let n = 0;
  const notes = createNotesRepo(db, { now: () => ++clock, newId: () => `id-${++n}` });
  const vectors = createVectorsRepo(db, { now: () => clock }, 'passage_vectors');
  const engine = fakeEngine();
  const indexer = createIndexer({ vectors, engine, modelId: 'm', dimension: FAKE_DIMENSION, textsOf: passageTexts, sleep: async () => undefined });
  const ask = async (question: string) => {
    const rows = await vectors.all('m');
    return askNotes(question, await notes.all(), new Map(rows.map((r) => [r.id, splitVectors(r.vector, FAKE_DIMENSION)])), engine);
  };
  return { db, notes, vectors, engine, indexer, ask };
}

describe('parcours complet, de la note enregistrée à la réponse', () => {
  it('calcule un vecteur par passage, les relit, et répond avec le bon passage', async () => {
    const p = await phone();
    for (const n of ASK_NOTES) await p.notes.create({ title: n.title, body: n.body });
    expect(await p.indexer.run()).toBe('done');
    const count = ASK_NOTES.reduce((sum, n) => sum + splitPassages(n.body).length, 0);
    expect(p.engine.calls).toHaveLength(count);
    const { found } = await p.ask('Quels vins choisir ?');
    expect(found[0].text).toContain('Sancerre');
    expect(found.length).toBeLessThanOrEqual(PASSAGES.maxShown);
  });
  it('utilise le texte actuel d’une note modifiée, même avant le nouveau calcul, et ignore la corbeille', async () => {
    const p = await phone();
    const note = await p.notes.create({ title: 'Liste', body: 'Racheter du cidre.' });
    await p.indexer.run();
    await p.notes.update(note.id, { title: 'Liste', body: 'Racheter du poiré.' });
    expect((await p.ask('Du poiré ?')).found[0].text).toBe('Racheter du poiré.');
    expect((await p.ask('Du cidre ?')).found).toEqual([]);
    await p.notes.trash(note.id);
    expect((await p.ask('Du poiré ?')).found).toEqual([]);
  });
  it('répond par les mots si le modèle de sens échoue', async () => {
    const engine = { embed: async () => Promise.reject(new Error('simulé')) };
    expect((await askNotes('Quels vins ?', ASK_NOTES, new Map(), engine)).found[0].noteId).toBe('salon');
  });
  it('efface les vecteurs des passages avec les données du téléphone', async () => {
    const p = await phone();
    await p.notes.create({ title: 'Jardin', body: 'Semer les tomates' });
    await p.indexer.run();
    await p.notes.wipe();
    expect(await p.db.all('SELECT * FROM passage_vectors')).toEqual([]);
  });
});

describe('recherche en trois temps', () => {
  const run = async (engine: Parameters<typeof askSteps>[3], timeoutMs = 1000) => {
    const steps: Step[] = [];
    await askSteps('Quels vins ?', ASK_NOTES, async () => new Map(), engine, (s) => steps.push(s), timeoutMs);
    return steps;
  };

  it('montre d’abord les résultats par les mots, puis ceux par le sens', async () => {
    const steps = await run(fakeEngine());
    expect(steps[0]).toMatchObject({ sense: 'running' });
    expect(steps[0].found[0].noteId).toBe('salon');
    expect(steps[1].sense).toBe('ok');
  });
  it('garde les résultats par les mots si le modèle ne répond jamais, échoue ou manque', async () => {
    for (const [engine, sense] of [
      [{ embed: () => new Promise<number[]>(() => undefined) }, 'slow'],
      [{ embed: async () => Promise.reject(new Error('simulé')) }, 'failed'],
      [null, 'absent'],
    ] as const) {
      const last = (await run(engine, 20)).at(-1)!;
      expect(last.sense).toBe(sense);
      expect(last.found[0].noteId).toBe('salon');
    }
  });
});

describe('phrase mise en avant', () => {
  const passage = (text: string) => [{ noteId: 'a', title: '', heading: '', index: 0, score: 1, text }];
  const engine = (scores: Record<string, number>) => ({
    embed: async (text: string) => {
      const s = scores[Object.keys(scores).find((k) => text.includes(k))!];
      return [s, Math.sqrt(1 - s * s)];
    },
  });
  it('met en avant la phrase nettement plus proche', async () => {
    const line = await bestLine([1, 0], passage('Semer en mars. Repiquer en mai.'), engine({ Semer: 0.5, Repiquer: 0.8 }));
    expect(line?.line).toBe('Repiquer en mai.');
  });
  it('ne met rien en avant dans une liste où tout se vaut, ni si rien n’est proche', async () => {
    expect(await bestLine([1, 0], passage('- Chinon\n- Morgon'), engine({ Chinon: 0.6, Morgon: 0.59 }))).toBeNull();
    expect(await bestLine([1, 0], passage('- Chinon\n- Morgon'), engine({ Chinon: 0.4, Morgon: 0.1 }))).toBeNull();
  });
  it('ne met jamais en avant une ligne de tags', async () => {
    const text = '- Chinon\n- Morgon\n#vins #cépages';
    expect(await bestLine([1, 0], passage(text), engine({ '#vins': 0.9, Chinon: 0.6, Morgon: 0.59 }))).toBeNull();
    expect((await bestLine([1, 0], passage(text), engine({ '#vins': 0.9, Chinon: 0.8, Morgon: 0.5 })))?.line).toBe('- Chinon');
  });
  it('affiche le passage sans signes Markdown', () => {
    expect(displayLines('- **Chinon** rouge\n1. Semer. Repiquer.', 'Repiquer.')).toEqual([
      [{ text: '• Chinon rouge', strong: false }],
      [{ text: '1. Semer.', strong: false }, { text: ' Repiquer.', strong: true }],
    ]);
  });
});
