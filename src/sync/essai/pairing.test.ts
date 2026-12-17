// Lot 7.0 : format des QR codes d'appairage et mots de vérification (clés fictives).
import { blake2b } from '@noble/hashes/blake2.js';

import { acceptText, fingerprint, joinText, parseAccept, parseJoin, verificationWords, WORDS } from './pairing';

const hash16 = (d: Uint8Array) => blake2b(d, { dkLen: 16 });
const b64url = (n: number, fill: number) => Buffer.from(new Uint8Array(n).fill(fill)).toString('base64url');

const join = { sign: b64url(32, 1), box: b64url(32, 2), pairingId: b64url(16, 3) };
const accept = { sign: b64url(32, 4), pairingId: join.pairingId, sealedVault: b64url(80, 5) };

describe('appairage par QR code (essai)', () => {
  it('relit exactement ce qu’il écrit', () => {
    expect(parseJoin(joinText(join))).toEqual(join);
    expect(parseAccept(acceptText(accept))).toEqual(accept);
  });

  it('refuse un QR code étranger ou abîmé', () => {
    expect(parseJoin('https://exemple.invalid')).toBeNull();
    expect(parseJoin(acceptText(accept))).toBeNull();
    expect(parseAccept(joinText(join))).toBeNull();
    expect(parseJoin(joinText({ ...join, sign: join.sign.slice(1) }))).toBeNull();
    expect(parseAccept(acceptText({ ...accept, sealedVault: 'abc' }))).toBeNull();
  });

  it('reste petit (QR code facile à lire)', () => {
    expect(joinText(join).length).toBeLessThan(140);
    expect(acceptText(accept).length).toBeLessThan(200);
  });

  it('donne les mêmes quatre mots sur les deux appareils, et d’autres si une clé change', () => {
    const a = verificationWords(join.sign, accept.sign, join.pairingId, hash16);
    expect(a).toHaveLength(4);
    expect(verificationWords(accept.sign, join.sign, join.pairingId, hash16)).toEqual(a);
    expect(verificationWords(b64url(32, 9), accept.sign, join.pairingId, hash16)).not.toEqual(a);
    expect(new Set(WORDS).size).toBe(256);
  });

  it('affiche une empreinte de clé lisible', () => {
    expect(fingerprint(new Uint8Array(32), hash16)).toMatch(/^[0-9a-f]{4}( [0-9a-f]{4}){3}$/);
  });
});
