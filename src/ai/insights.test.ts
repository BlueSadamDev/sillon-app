// Gardien, consignes, moteur et tâches d'insight, avec un modèle simulé et des notes fictives.
import { FIXTURE_NOTES } from './__fixtures__/notes-fr';
import { checkAnswer, checkQuote, checkSummary, checkTags, citedSources, withoutCitations } from './guard';
import { answerQuestion, findQuotes, proposeTags, summarizeNote } from './insights';
import { numberedExcerpts, questionMessages, summaryMessages } from './prompts';
import { INSIGHTS, WRITER_MODEL } from './settings';
import { fakeBackend } from './testing/fakeWriter';
import { checkWriterCandidate, checkWriterDigest, isInstalledWriterValid } from './modelCheck';
import { createWriterEngine } from './writerEngine';

const note = (id: string) => FIXTURE_NOTES.find((n) => n.id === id)!;

describe('gardien : citations', () => {
  it('lit les numéros d’extraits cités', () => {
    expect(citedSources('Oui [2].')).toEqual([2]);
    expect(citedSources('Selon [3] et [1, 2].')).toEqual([1, 2, 3]);
    expect(citedSources('Aucune citation')).toEqual([]);
  });
  it('retire les citations du texte montré', () => {
    expect(withoutCitations('On repique en mai [2].')).toBe('On repique en mai.');
  });
});

describe('gardien : réponse à une question', () => {
  it('accepte une réponse qui cite un extrait fourni', () => {
    expect(checkAnswer('En mai, après les gelées [2].', 3)).toEqual({
      ok: true,
      value: { kind: 'answer', text: 'En mai, après les gelées.', sources: [2] },
    });
  });
  it('accepte « Je ne sais pas » seul', () => {
    expect(checkAnswer('Je ne sais pas.', 3)).toEqual({ ok: true, value: { kind: 'unknown' } });
  });
  it('refuse une réponse sans source', () => {
    expect(checkAnswer('En mai.', 3)).toEqual({ ok: false, reason: 'no-source' });
  });
  it('refuse une source qui n’a pas été donnée', () => {
    expect(checkAnswer('En mai [4].', 3)).toEqual({ ok: false, reason: 'bad-source' });
    expect(checkAnswer('En mai [0].', 3)).toEqual({ ok: false, reason: 'bad-source' });
  });
  it('refuse une réponse vide ou trop longue', () => {
    expect(checkAnswer('   ', 3)).toEqual({ ok: false, reason: 'empty' });
    expect(checkAnswer(`${'mot '.repeat(200)}[1]`, 3)).toEqual({ ok: false, reason: 'too-long' });
  });
});

describe('gardien : résumé et tags', () => {
  it('accepte un résumé court et coupe un résumé trop long à une phrase entière', () => {
    expect(checkSummary('Nuits courtes à cause des écrans et du café.').ok).toBe(true);
    const long = `${'Une phrase de bonne taille. '.repeat(20)}`;
    const res = checkSummary(long);
    expect(res.ok && res.value.length <= INSIGHTS.summaryMaxChars && res.value.endsWith('.')).toBe(true);
  });
  it('refuse un résumé vide, trop court ou « Je ne sais pas »', () => {
    expect(checkSummary('').ok).toBe(false);
    expect(checkSummary('Oui.').ok).toBe(false);
    expect(checkSummary('Je ne sais pas résumer cette note, désolé.').ok).toBe(false);
  });
  it('ne garde que des tags d’un seul mot, sans doublon ni tag déjà dans la note', () => {
    const res = checkTags("#Course, plan d'entraînement, semi-marathon, course, sommeil", ['sommeil']);
    expect(res).toEqual({ ok: true, value: ['course', 'semi-marathon'] });
  });
  it('limite le nombre de tags et refuse une réponse sans tag valable', () => {
    const res = checkTags('a1, b2, c3, d4, e5', []);
    expect(res.ok && res.value.length).toBe(INSIGHTS.maxTags);
    expect(checkTags("plan d'entraînement, deux mots", []).ok).toBe(false);
  });
});

describe('gardien : phrase recopiée d’une note', () => {
  const NOTE = "Plan d'entraînement\nObjectif : boucler 21 km en avril. Trois sorties par semaine.";
  it('accepte une phrase qui figure dans la note, même avec d’autres majuscules ou guillemets', () => {
    expect(checkQuote('Objectif : boucler 21 km en avril.', NOTE)).toEqual({ ok: true, value: 'Objectif : boucler 21 km en avril.' });
    expect(checkQuote('« objectif : boucler 21 km en avril »', NOTE).ok).toBe(true);
    expect(checkQuote('Trois sorties par semaine.', NOTE).ok).toBe(true);
  });
  it('accepte l’apostrophe droite ou courbe', () => {
    expect(checkQuote('Plan d’entraînement', NOTE).ok).toBe(true);
  });
  it('retrouve une phrase dans une liste à puces, sans les puces', () => {
    const list = '# Vins\n- Chinon rouge\n- Muscadet frais\n* **Sancerre** blanc';
    expect(checkQuote('Chinon rouge', list)).toEqual({ ok: true, value: 'Chinon rouge' });
    expect(checkQuote('Chinon rouge Muscadet frais', list).ok).toBe(true);
    expect(checkQuote('Sancerre blanc', list)).toEqual({ ok: true, value: 'Sancerre blanc' });
  });
  it('refuse une phrase inventée ou arrangée', () => {
    expect(checkQuote('Il faut courir 42 km en mai.', NOTE)).toEqual({ ok: false, reason: 'bad-quote' });
    expect(checkQuote('Boucler 21 km en avril, objectif', NOTE).ok).toBe(false);
  });
  it('comprend « Non » et « Je ne sais pas » comme une absence de réponse', () => {
    expect(checkQuote('Non', NOTE)).toEqual({ ok: false, reason: 'no-answer' });
    expect(checkQuote('Non.', NOTE)).toEqual({ ok: false, reason: 'no-answer' });
    expect(checkQuote('Je ne sais pas.', NOTE)).toEqual({ ok: false, reason: 'no-answer' });
    expect(checkQuote('  ', NOTE)).toEqual({ ok: false, reason: 'empty' });
  });
  it('refuse une réponse sans vrai mot ni chiffre', () => {
    expect(checkQuote('km', NOTE)).toEqual({ ok: false, reason: 'bad-quote' });
    expect(checkQuote('de', NOTE)).toEqual({ ok: false, reason: 'bad-quote' });
  });
  it('accepte une réponse courte et montre la phrase entière de la note', () => {
    expect(checkQuote('21 km.', NOTE)).toEqual({ ok: true, value: 'Objectif : boucler 21 km en avril.' });
    expect(checkQuote('Trois sorties', NOTE)).toEqual({ ok: true, value: 'Trois sorties par semaine.' });
  });
});

describe('recherche de la réponse extrait par extrait', () => {
  const excerpts = [
    { id: 'a', title: 'Jardin', body: 'Semer les tomates fin mars. Repiquer en mai.' },
    { id: 'b', title: 'Budget', body: 'Loyer : 1 050 euros.' },
  ];
  const run = async (replies: string[], stopAfter?: number) => {
    const fake = fakeBackend(replies);
    const engine = createWriterEngine('modele', fake.backend, 1_000_000);
    try {
      return { quotes: await findQuotes(engine, 'Quand repiquer ?', excerpts, stopAfter), asked: fake.asked };
    } finally {
      await engine.release();
    }
  };

  it('rend la phrase et la note d’où elle vient', async () => {
    const { quotes } = await run(['Repiquer en mai.', 'Non']);
    expect(quotes).toEqual([{ noteId: 'a', quote: 'Repiquer en mai.' }]);
  });
  it('rend rien quand aucun extrait ne répond', async () => {
    expect((await run(['Non', 'Non'])).quotes).toEqual([]);
  });
  it('refuse une phrase inventée, puis recommence une fois', async () => {
    const { quotes, asked } = await run(['Repiquer en juin.', 'Repiquer en mai.', 'Non']);
    expect(quotes).toEqual([{ noteId: 'a', quote: 'Repiquer en mai.' }]);
    expect(asked).toHaveLength(3);
  });
  it('s’arrête quand assez de phrases sont trouvées', async () => {
    const { quotes, asked } = await run(['Repiquer en mai.', 'Loyer : 1 050 euros.'], 1);
    expect(quotes).toHaveLength(1);
    expect(asked).toHaveLength(1);
  });
});

describe('consignes', () => {
  it('numérote les extraits et n’en donne pas plus que prévu', () => {
    const out = numberedExcerpts(FIXTURE_NOTES.slice(0, 8));
    expect(out).toContain('[1] ');
    expect(out).toContain(`[${INSIGHTS.maxExcerpts}] `);
    expect(out).not.toContain(`[${INSIGHTS.maxExcerpts + 1}] `);
  });
  it('demande de répondre « Je ne sais pas » quand rien ne répond, et d’éviter « la personne »', () => {
    expect(questionMessages('Quand ?', [note('jardin')])[1].content).toContain('Je ne sais pas');
    expect(summaryMessages(note('sommeil'))[1].content).toContain('la personne');
  });
  it('coupe une note très longue', () => {
    const long = { title: 'Long', body: 'x'.repeat(INSIGHTS.noteChars * 3) };
    expect(summaryMessages(long)[1].content.length).toBeLessThan(INSIGHTS.noteChars + 400);
  });
});

describe('tâches d’insight avec un modèle simulé', () => {
  const engines: ReturnType<typeof createWriterEngine>[] = [];
  // Le moteur garde un minuteur de libération : on le libère à la fin de chaque test.
  afterEach(async () => {
    await Promise.all(engines.splice(0).map((e) => e.release()));
  });
  const engineFor = (replies: string[]) => {
    const fake = fakeBackend(replies);
    const engine = createWriterEngine('modele', fake.backend, 1_000_000);
    engines.push(engine);
    return { ...fake, engine };
  };

  it('résume une note', async () => {
    const { engine } = engineFor(['Nuits courtes à cause des écrans et du café tardif.']);
    expect(await summarizeNote(engine, note('sommeil'))).toEqual({ ok: true, value: 'Nuits courtes à cause des écrans et du café tardif.' });
  });

  it('recommence une fois quand le gardien refuse, puis réussit', async () => {
    const { engine, asked } = engineFor(["plan d'entraînement", 'course, semi-marathon']);
    const res = await proposeTags(engine, note('course'), []);
    expect(res).toEqual({ ok: true, value: ['course', 'semi-marathon'] });
    expect(asked).toHaveLength(2);
    expect(asked[1].length).toBe(asked[0].length + 1);
  });

  it('abandonne après la nouvelle tentative', async () => {
    const { engine, asked } = engineFor(['n’importe quoi [9]']);
    const res = await answerQuestion(engine, 'Quand ?', [{ id: 'n1', title: 'A', body: 'B' }]);
    expect(res).toEqual({ ok: false, reason: 'bad-source' });
    expect(asked).toHaveLength(INSIGHTS.retries + 1);
  });

  it('rend les identifiants des notes citées, pas des numéros', async () => {
    const { engine } = engineFor(['Repiquer en mai [2].']);
    const res = await answerQuestion(engine, 'Quand repiquer ?', [
      { id: 'note-course', title: 'Course', body: '…' },
      { id: 'note-jardin', title: 'Jardin', body: '…' },
    ]);
    expect(res).toEqual({ ok: true, value: { kind: 'answer', text: 'Repiquer en mai.', noteIds: ['note-jardin'] } });
  });

  it('rend « je ne sais pas » sans note source', async () => {
    const { engine } = engineFor(['Je ne sais pas.']);
    expect(await answerQuestion(engine, 'Code ?', [{ id: 'n1', title: 'A', body: 'B' }])).toEqual({ ok: true, value: { kind: 'unknown' } });
  });
});

describe('moteur de rédaction', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('charge à la demande, une seule fois, puis libère après le délai', async () => {
    const { backend, events } = fakeBackend(['a', 'b']);
    const engine = createWriterEngine('modele', backend, 5000);
    expect(engine.isLoaded()).toBe(false);
    await engine.write([]);
    await engine.write([]);
    expect(events).toEqual(['load']);
    expect(engine.isLoaded()).toBe(true);
    await jest.advanceTimersByTimeAsync(5001);
    expect(events).toEqual(['load', 'release']);
    expect(engine.isLoaded()).toBe(false);
    await engine.write([]);
    expect(events).toEqual(['load', 'release', 'load']);
  });

  it('libère tout de suite sur demande', async () => {
    const { backend, events } = fakeBackend(['a']);
    const engine = createWriterEngine('modele', backend, 5000);
    await engine.write([]);
    await engine.release();
    expect(events).toEqual(['load', 'release']);
  });

  it('fait passer les demandes l’une après l’autre', async () => {
    const { backend, asked } = fakeBackend(['un', 'deux']);
    const engine = createWriterEngine('modele', backend, 5000);
    const [a, b] = await Promise.all([engine.write([{ role: 'user', content: '1' }]), engine.write([{ role: 'user', content: '2' }])]);
    expect([a, b]).toEqual(['un', 'deux']);
    expect(asked.map((m) => m[0].content)).toEqual(['1', '2']);
  });
});

describe('vérification du fichier du modèle de rédaction', () => {
  it('accepte seulement la bonne taille et la bonne empreinte', () => {
    expect(checkWriterCandidate({ name: 'x.gguf', sizeBytes: WRITER_MODEL.sizeBytes })).toBeNull();
    expect(checkWriterCandidate({ name: 'x.gguf', sizeBytes: 1000 })).toBe('wrong-size');
    expect(checkWriterCandidate({ name: 'x.bin', sizeBytes: WRITER_MODEL.sizeBytes })).toBe('not-gguf');
    expect(checkWriterDigest(WRITER_MODEL.sha256.toUpperCase())).toBeNull();
    expect(checkWriterDigest('abc')).toBe('wrong-file');
  });
  it('reconnaît un modèle installé et vérifié', () => {
    const record = { modelId: WRITER_MODEL.id, sha256: WRITER_MODEL.sha256, sizeBytes: WRITER_MODEL.sizeBytes };
    expect(isInstalledWriterValid(record, WRITER_MODEL.sizeBytes)).toBe(true);
    expect(isInstalledWriterValid(record, 5)).toBe(false);
    expect(isInstalledWriterValid(null, WRITER_MODEL.sizeBytes)).toBe(false);
  });
});
