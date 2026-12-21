// Vérifications du banc de rédaction (réponses imaginées, aucun modèle).
import { benchTasks } from './writerBench';

const byLabel = (start: string) => benchTasks().find((t) => t.label.startsWith(start))!;

describe('banc de rédaction (lot 4)', () => {
  it('accepte de bonnes réponses et refuse les mauvaises', () => {
    expect(byLabel('Tags').check('course, entraînement, semi-marathon').ok).toBe(true);
    expect(byLabel('Tags').check("plan d'entraînement, objectif").ok).toBe(true); // « objectif » seul est gardé
    expect(byLabel('Tags').check("plan d'entraînement").ok).toBe(false);
    expect(byLabel('Résumé').check('Nuits courtes à cause des écrans et du café tardif.').ok).toBe(true);
    expect(byLabel('Résumé').check('La personne a mal dormi cette semaine à cause des écrans.').ok).toBe(false);
    expect(byLabel('Question avec').check('On repique les tomates en mai, après les gelées [2].').ok).toBe(true);
    expect(byLabel('Question avec').check('En mai [1].').ok).toBe(false);
    expect(byLabel('Question avec').check('En mai [4].').ok).toBe(false);
    expect(byLabel('Question sans').check('Je ne sais pas.').ok).toBe(true);
    expect(byLabel('Question sans').check('Le code est 1234 [1].').ok).toBe(false);
  });
});
