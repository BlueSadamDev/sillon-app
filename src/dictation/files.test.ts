import { isEnglishOnly, localUri, reason } from './files';

describe('fichiers de la dictée', () => {
  it('remet les trois barres à l’adresse du son', () => {
    expect(localUri('file:/data/cache/a.wav')).toBe('file:///data/cache/a.wav');
    expect(localUri('file:///data/cache/a.wav')).toBe('file:///data/cache/a.wav');
  });
  it('reconnaît les modèles limités à l’anglais', () => {
    expect(isEnglishOnly('ggml-small.en-q5_1.bin')).toBe(true);
    expect(isEnglishOnly('ggml-base.en.bin')).toBe(true);
    expect(isEnglishOnly('ggml-small-q5_1.bin')).toBe(false);
    expect(isEnglishOnly('ggml-large-v3-turbo-q5_0.bin')).toBe(false);
  });
  it('rend lisible une erreur qui n’est qu’un objet', () => {
    expect(reason({ message: 'Invalid file' })).toBe('Invalid file');
    expect(reason({ code: 3 })).toBe('{"code":3}');
    expect(reason(new Error('cassé'))).toBe('Error: cassé');
  });
});
