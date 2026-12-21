// Vérifications automatiques du banc de rédaction (réponses imaginées, aucun modèle).
import { benchTasks, numberedExcerpts } from './writerBench';

const byLabel = (start: string) => benchTasks().find((t) => t.label.startsWith(start))!;

describe('banc de rédaction (lot 4)', () => {
  it('numérote les extraits', () => {
    expect(numberedExcerpts([{ id: 'a', title: 'T', body: 'B' }])).toBe('[1] T\nB');
  });

  it('accepte de bonnes réponses et refuse les mauvaises', () => {
    expect(byLabel('Tags').check('course, entraînement, semi-marathon').ok).toBe(true);
    expect(byLabel('Tags').check('Voici des tags : #course').ok).toBe(false);
    expect(byLabel('Question avec').check('On repique les tomates en mai, après les gelées [2].').ok).toBe(true);
    expect(byLabel('Question avec').check('En mai [1].').ok).toBe(false);
    expect(byLabel('Question sans').check('Je ne sais pas.').ok).toBe(true);
    expect(byLabel('Question sans').check('Le code est 1234.').ok).toBe(false);
    expect(byLabel('Pistes').check('Couper le téléphone à 22 h [1]\nReprendre la sortie longue du dimanche [2]').ok).toBe(true);
    expect(byLabel('Pistes').check('Dormir plus.').ok).toBe(false);
  });
});
