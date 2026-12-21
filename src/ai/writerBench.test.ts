// Vérifications du banc de rédaction (réponses imaginées, aucun modèle).
import { FIXTURE_QUESTIONS } from './__fixtures__/questions-fr';
import { QUESTION_PROMPTS } from './prompts';
import { benchTasks, evaluateQuestion, questionCases, questionMessagesFor } from './writerBench';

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

  it('les trois formulations de la consigne demandent « Je ne sais pas » et numérotent les extraits', () => {
    const c = questionCases()[0];
    for (const v of QUESTION_PROMPTS) {
      const all = questionMessagesFor(c, v)
        .map((m) => m.content)
        .join('\n');
      expect(all).toContain('Je ne sais pas');
      expect(all).toContain('[3] ');
      expect(all).toContain(c.question.text);
    }
    expect(questionMessagesFor(c, 'C').length).toBe(6);
    expect(questionMessagesFor(c, 'A').length).toBe(2);
  });
});
