/// <reference types="node" />
// Tests de l'enveloppe (lot 7.0) : mêmes octets signés que le relais, contenu illisible sans la clé.
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { createPrivateKey, randomBytes, sign } from 'crypto';

import {
  fromBase64,
  header,
  openEnvelope,
  pad,
  seal,
  SHARED_VECTOR,
  signedBytes,
  toBase64,
  toBase64Url,
  unpad,
  type EnvelopeCrypto,
} from './envelope';

const privateKey = createPrivateKey({
  key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(SHARED_VECTOR.seed, 'hex')]),
  format: 'der',
  type: 'pkcs8',
});

function nodeCrypto(key: Uint8Array): EnvelopeCrypto {
  const ad = (s: string) => new TextEncoder().encode(s);
  return {
    sign: (data) => new Uint8Array(sign(null, data, privateKey)),
    seal: (plain, a) => {
      const nonce = new Uint8Array(randomBytes(24));
      const c = xchacha20poly1305(key, nonce, ad(a)).encrypt(plain);
      const out = new Uint8Array(24 + c.length);
      out.set(nonce);
      out.set(c, 24);
      return out;
    },
    open: (box, a) => {
      try {
        return xchacha20poly1305(key, box.slice(0, 24), ad(a)).decrypt(box.slice(24));
      } catch {
        return null;
      }
    },
  };
}

it('signe exactement les mêmes octets que le relais (vecteur partagé)', () => {
  const sig = sign(null, signedBytes(SHARED_VECTOR.head, SHARED_VECTOR.payload), privateKey);
  expect(Buffer.from(sig).toString('base64')).toBe(SHARED_VECTOR.sig);
  expect(header(SHARED_VECTOR.head)).toBe(`sillon-v0\ndoc-essai-0000000001\n${SHARED_VECTOR.head.deviceId}\n1\n1\nupdate\n`);
});

it('encode le base64 comme Node.js', () => {
  for (let n = 0; n < 40; n++) {
    const b = new Uint8Array(randomBytes(n));
    expect(toBase64(b)).toBe(Buffer.from(b).toString('base64'));
    expect(toBase64Url(b)).toBe(Buffer.from(b).toString('base64url'));
    expect(Array.from(fromBase64(toBase64(b))!)).toEqual(Array.from(b));
    expect(Array.from(fromBase64(toBase64Url(b))!)).toEqual(Array.from(b));
  }
  expect(fromBase64('pas du base64 !')).toBeNull();
});

it('arrondit la taille et la retrouve', () => {
  expect(pad(new Uint8Array(10)).length).toBe(256);
  expect(pad(new Uint8Array(253)).length).toBe(1024);
  const data = new Uint8Array(randomBytes(3000));
  expect(Array.from(unpad(pad(data))!)).toEqual(Array.from(data));
  expect(() => pad(new Uint8Array(70_000))).toThrow();
});

it('chiffre le contenu et refuse un message déplacé ou abîmé', () => {
  const c = nodeCrypto(new Uint8Array(randomBytes(32)));
  const plain = new TextEncoder().encode('Modification fictive');
  const env = seal({ ...SHARED_VECTOR.head, seq: 5 }, plain, c);
  expect(Buffer.from(fromBase64(env.payload)!).includes(Buffer.from('fictive'))).toBe(false);
  expect(new TextDecoder().decode(openEnvelope(env, c)!)).toBe('Modification fictive');
  expect(openEnvelope({ ...env, seq: 6 }, c)).toBeNull();
  expect(openEnvelope({ ...env, docId: 'doc-essai-0000000002' }, c)).toBeNull();
  expect(openEnvelope(env, nodeCrypto(new Uint8Array(32)))).toBeNull();
});
