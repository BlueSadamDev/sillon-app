// Lot 7.0 (prototype) : enveloppe d'un message de synchronisation (étude, section 7.1), côté app.
// Même construction que server/src/envelope.ts ; le vecteur partagé (envelope.test.ts et
// server/test/relay.test.ts) garantit que l'app et le relais signent exactement les mêmes octets.
// Le contenu est chiffré ici, avec une clé qui ne quitte jamais l'appareil : le relais ne le lit pas.
// Les fonctions de chiffrement sont passées en paramètre (libsodium sur le téléphone, Node.js en test).

export type Kind = 'update' | 'snapshot';
export type Head = { docId: string; deviceId: string; seq: number; epoch: number; kind: Kind };
export type Envelope = Head & { payload: string; sig: string };

export type EnvelopeCrypto = {
  sign: (data: Uint8Array) => Uint8Array;
  /** Chiffre `plain` ; `ad` (donnée associée) est authentifiée sans être chiffrée. Renvoie nonce + chiffré. */
  seal: (plain: Uint8Array, ad: string) => Uint8Array;
  /** Renvoie null si le contenu ou la donnée associée a été modifié. */
  open: (box: Uint8Array, ad: string) => Uint8Array | null;
};

/** Paliers de taille : le relais ne voit qu'une taille arrondie (étude, section 4.4). */
export const SIZE_STEPS = [256, 1024, 4096, 16384, 65536 - 64];

export function header(h: Head): string {
  return `sillon-v0\n${h.docId}\n${h.deviceId}\n${h.seq}\n${h.epoch}\n${h.kind}\n`;
}

export function signedBytes(h: Head, payload: Uint8Array): Uint8Array {
  const head = new TextEncoder().encode(header(h));
  const out = new Uint8Array(head.length + payload.length);
  out.set(head, 0);
  out.set(payload, head.length);
  return out;
}

/** Complète le contenu jusqu'au palier suivant : 4 octets de longueur, le contenu, des zéros. */
export function pad(data: Uint8Array): Uint8Array {
  const need = data.length + 4;
  const size = SIZE_STEPS.find((s) => s >= need);
  if (size === undefined) throw new Error('contenu trop gros pour une enveloppe');
  const out = new Uint8Array(size);
  new DataView(out.buffer).setUint32(0, data.length);
  out.set(data, 4);
  return out;
}

export function unpad(padded: Uint8Array): Uint8Array | null {
  if (padded.length < 4) return null;
  const len = new DataView(padded.buffer, padded.byteOffset, padded.byteLength).getUint32(0);
  return len + 4 <= padded.length ? padded.slice(4, 4 + len) : null;
}

export function seal(h: Head, plain: Uint8Array, c: EnvelopeCrypto): Envelope {
  const box = c.seal(pad(plain), header(h));
  return { ...h, payload: toBase64(box), sig: toBase64(c.sign(signedBytes(h, box))) };
}

/** Déchiffre le contenu d'une enveloppe (la signature est vérifiée par le relais et, au lot 7, par l'app). */
export function openEnvelope(e: Envelope, c: EnvelopeCrypto): Uint8Array | null {
  const box = fromBase64(e.payload);
  if (!box) return null;
  const padded = c.open(box, header(e));
  return padded ? unpad(padded) : null;
}

// Base64 écrit ici (pas de dépendance) : standard pour le contenu, « url » sans « = » pour l'identifiant.
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function toBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += ALPHABET[(n >> 18) & 63] + ALPHABET[(n >> 12) & 63];
    out += i + 1 < bytes.length ? ALPHABET[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? ALPHABET[n & 63] : '=';
  }
  return out;
}

export function fromBase64(text: string): Uint8Array | null {
  const clean = text.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  if (/[^A-Za-z0-9+/]/.test(clean) || clean.length % 4 === 1) return null;
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let bits = 0;
  let value = 0;
  let j = 0;
  for (const ch of clean) {
    value = (value << 6) | ALPHABET.indexOf(ch);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[j++] = (value >> bits) & 0xff;
    }
  }
  return out;
}

export function toBase64Url(bytes: Uint8Array): string {
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Identifiant aléatoire (note ou essai) accepté par le relais : 22 caractères base64url. */
export function randomId(random: (n: number) => Uint8Array, prefix = ''): string {
  return prefix + toBase64Url(random(16));
}

/** Vecteur partagé avec le relais (server/test/relay.test.ts) : clé RFC 8032 test 1, contenu 00…1f. */
export const SHARED_VECTOR = {
  seed: '9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60',
  head: { docId: 'doc-essai-0000000001', deviceId: '11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo', seq: 1, epoch: 1, kind: 'update' } as Head,
  payload: Uint8Array.from({ length: 32 }, (_, i) => i),
  sig: 'g9cwcDJXRs1rj4pSXO3mvYgnj7HNjODHVURV/XLVvDF5St2io75IMXtVUhY3WWCOSbLSmn4uzuuazAY90+IHAQ==',
};
