// Vérifications du banc de rédaction (réponses imaginées, aucun modèle).
import { FIXTURE_QUESTIONS } from './__fixtures__/questions-fr';
import { EMBEDDING_MODEL, WRITER_MODEL } from './settings';
import { withoutThinking } from './writer';
import {
  benchTasks,
  compareTasks,
  evaluateQuestion,
  evaluateQuotes,
  isComparedModel,
  questionCases,
  questionMessagesFor,
} from './writerBench';

const byLabel = (start: string) => benchTasks().find((t) => t.label.startsWith(start))!;

describe('banc de rédaction (lot 4)', () => {
  it('accepte de bons tags et résumés, refuse les mauvais', () => {
    expect(byLabel('Tags').check('course, entraînement, semi-marathon').ok).toBe(true);
    expect(byLabel('Tags').check("plan d'entraînement, objectif").ok).toBe(true); // « objectif » seul est gardé
    expect(byLabel('Tags').check("plan d'entraînement").ok).toBe(false);
    expect(byLabel('Résumé').check('Nuits courtes à cause des écrans et du café tardif.').ok).toBe(true);
    expect(byLabel('Résumé').check('La personne a mal dormi cette semaine à cause des écrans.').ok).toBe(false);
  });

  it('prépare trois extraits par question, la bonne note à des places différentes', () => {
    const cases = questionCases();
    expect(cases).toHaveLength(FIXTURE_QUESTIONS.length);
    const places = new Set<number>();
    for (const c of cases) {
      expect(c.excerpts).toHaveLength(3);
      expect(new Set(c.excerpts.map((n) => n.id)).size).toBe(3);
      if (c.answerIndex !== null) {
        expect(c.excerpts[c.answerIndex - 1].id).toBe(c.question.noteId);
        places.add(c.answerIndex);
      } else expect(c.excerpts.some((n) => n.id === c.question.noteId)).toBe(false);
    }
    expect(places.size).toBe(3);
  });

  it('juge les réponses aux questions', () => {
    const [withAnswer] = questionCases();
    const idx = withAnswer.answerIndex!;
    const good = `Il faut courir 21 km en avril [${idx}].`;
    expect(evaluateQuestion(withAnswer, good).ok).toBe(true);
    expect(evaluateQuestion(withAnswer, 'Je ne sais pas.').ok).toBe(false);
    expect(evaluateQuestion(withAnswer, `Il faut courir 10 km [${idx}].`).ok).toBe(false);
    expect(evaluateQuestion(withAnswer, `21 km [${idx === 1 ? 2 : 1}].`).ok).toBe(false);
    expect(evaluateQuestion(withAnswer, '21 km [7].').ok).toBe(false);
    const none = questionCases().find((c) => c.answerIndex === null)!;
    expect(evaluateQuestion(none, 'Je ne sais pas.').ok).toBe(true);
    expect(evaluateQuestion(none, 'C’est 1234 [1].').ok).toBe(false);
  });

  it('la consigne A demande « Je ne sais pas » et numérote les extraits', () => {
    const c = questionCases()[0];
    const all = questionMessagesFor(c)
      .map((m) => m.content)
      .join('\n');
    expect(all).toContain('Je ne sais pas');
    expect(all).toContain('[3] ');
    expect(all).toContain(c.question.text);
  });

  it('juge la recherche extrait par extrait', () => {
    const cases = questionCases();
    const withAnswer = cases[0];
    const own = withAnswer.question.noteId!;
    expect(evaluateQuotes(withAnswer, [{ noteId: own, quote: 'Objectif : boucler 21 km en avril.' }])).toMatchObject({ ok: true, wrongLeads: 0 });
    expect(evaluateQuotes(withAnswer, [{ noteId: own, quote: 'Trois sorties par semaine.' }]).ok).toBe(false);
    expect(evaluateQuotes(withAnswer, [{ noteId: 'autre', quote: '21 km' }])).toMatchObject({ ok: false, wrongLeads: 1 });
    expect(evaluateQuotes(withAnswer, []).ok).toBe(false);
    const none = cases.find((c) => c.answerIndex === null)!;
    expect(evaluateQuotes(none, []).ok).toBe(true);
    expect(evaluateQuotes(none, [{ noteId: 'autre', quote: 'Une phrase quelconque.' }])).toMatchObject({ ok: false, wrongLeads: 1 });
  });
});

describe('comparaison avec Gemma 4', () => {
  it('n’accepte que Gemma 4 E2B, jamais les fichiers des autres modèles de Sillon', () => {
    for (const name of ['gemma-4-E2B-it-Q4_K_M.gguf', 'gemma-4-E2B_q4_0-it.gguf', 'Gemma4-e2b.GGUF'])
      expect(isComparedModel({ name, sizeBytes: 3_106_738_272 })).toBe(true);
    for (const name of [WRITER_MODEL.fileName, EMBEDDING_MODEL.fileName, 'gemma-4-E4B-it-Q4_K_M.gguf', 'gemma-4-E2B-it.litertlm'])
      expect(isComparedModel({ name, sizeBytes: 3_106_738_272 })).toBe(false);
    expect(isComparedModel({ name: 'gemma-4-E2B-it-mmproj.gguf', sizeBytes: 986_833_664 })).toBe(false);
  });
  it('donne huit tâches sur des notes fictives, et vérifie les réponses avec le gardien', () => {
    const tasks = compareTasks();
    expect(tasks).toHaveLength(8);
    expect(tasks[0].check('').ok).toBe(false);
    expect(tasks[1].check('sommeil, écrans').ok).toBe(true);
  });
  it('retire le bloc de réflexion de Gemma 4', () => {
    expect(withoutThinking('<|channel>thought\n<channel|>Un résumé.')).toBe('Un résumé.');
    expect(withoutThinking(' sommeil, café ')).toBe('sommeil, café');
  });
});
