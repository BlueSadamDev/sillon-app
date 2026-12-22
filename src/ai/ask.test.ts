import { askNotes } from './ask';
import { fakeBackend } from './testing/fakeWriter';
import { createWriterEngine } from './writerEngine';

const notes = [
  { id: 'a', title: 'Jardin', body: 'Semer les tomates fin mars. Repiquer en mai.' },
  { id: 'b', title: 'Budget', body: 'Loyer : 1 050 euros.' },
  { id: 'c', title: 'Idées', body: 'Apprendre la guitare.' },
];

async function run(replies: string[], candidates = notes, question = 'Quand repiquer ?') {
  const fake = fakeBackend(replies);
  const engine = createWriterEngine('modele', fake.backend, 1_000_000);
  try {
    return { result: await askNotes(engine, question, candidates), asked: fake.asked };
  } finally {
    await engine.release();
  }
}

describe('question posée à ses notes', () => {
  it('rend la phrase trouvée avec sa note', async () => {
    const { result } = await run(['Repiquer en mai.', 'Non', 'Non']);
    expect(result).toEqual({ kind: 'found', quotes: [{ noteId: 'a', quote: 'Repiquer en mai.' }] });
  });
  it('dit « je ne sais pas » sans appeler le modèle quand aucune note n’est proche', async () => {
    const { result, asked } = await run([], []);
    expect(result).toEqual({ kind: 'unknown' });
    expect(asked).toHaveLength(0);
  });
  it('dit « je ne sais pas » quand aucun extrait ne répond ou quand la phrase est inventée', async () => {
    expect((await run(['Non', 'Non', 'Non'])).result).toEqual({ kind: 'unknown' });
    expect((await run(['Repiquer en juin.', 'Repiquer en juillet.', 'Non', 'Non', 'Non'])).result).toEqual({ kind: 'unknown' });
  });
  it('ne fait rien pour une question vide', async () => {
    const { result, asked } = await run([], notes, '   ');
    expect(result).toEqual({ kind: 'unknown' });
    expect(asked).toHaveLength(0);
  });
  it('arrête de chercher après le nombre de phrases voulu', async () => {
    const { result, asked } = await run(['Repiquer en mai.', 'Loyer : 1 050 euros.', 'Apprendre la guitare.']);
    expect(result.kind === 'found' && result.quotes).toHaveLength(2);
    expect(asked).toHaveLength(2);
  });
});
