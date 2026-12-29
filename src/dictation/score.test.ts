import { wordErrors, wordsOf } from './score';

describe('erreurs de transcription', () => {
  it('ignore majuscules, ponctuation et type d’apostrophe', () => {
    expect(wordsOf('J’ai dit : « Oui » !')).toEqual(['j', 'ai', 'dit', 'oui']);
    expect(wordErrors('Penser à l’eau.', "penser à l'eau")).toEqual({ errors: 0, words: 4 });
  });
  it('compte les mots remplacés, oubliés et ajoutés', () => {
    expect(wordErrors('acheter du beurre salé', 'acheter du beure')).toEqual({ errors: 2, words: 4 });
    expect(wordErrors('arroser les tomates', 'arroser toutes les tomates').errors).toBe(1);
    expect(wordErrors('bonjour', '').errors).toBe(1);
  });
});
