// Lot 7.0 (banc d'essai) : clés de l'appareil d'essai et chiffrement des enveloppes avec libsodium.
// Les clés sont tirées au sort sur l'appareil et rangées dans son coffre sécurisé (expo-secure-store).
// Aucune ne sort de l'appareil : le relais ne reçoit que la clé publique (identifiant d'appareil).
import * as SecureStore from 'expo-secure-store';
import {
  crypto_aead_xchacha20poly1305_ietf_decrypt,
  crypto_aead_xchacha20poly1305_ietf_encrypt,
  crypto_sign_detached,
  crypto_sign_keypair,
  crypto_sign_seed_keypair,
  randombytes_buf,
} from 'react-native-libsodium';

import { fromBase64, toBase64, toBase64Url, type EnvelopeCrypto } from './envelope';

const SIGN_KEY = 'essai-synchro-cle-signature';
const VAULT_KEY = 'essai-synchro-cle-coffre';
/** Adresse du relais saisie dans le banc « Relais » (….ts.net:8443), gardée sur l'appareil seulement. */
export const RELAY_ADDRESS_KEY = 'essai-synchro-adresse';

export type TestIdentity = { deviceId: string; secretKey: Uint8Array; crypto: EnvelopeCrypto };

export function sodiumEnvelopeCrypto(secretKey: Uint8Array, vaultKey: Uint8Array): EnvelopeCrypto {
  return {
    sign: (data) => crypto_sign_detached(data, secretKey),
    seal: (plain, ad) => {
      const nonce = randombytes_buf(24);
      const c = crypto_aead_xchacha20poly1305_ietf_encrypt(plain, ad, null, nonce, vaultKey);
      const out = new Uint8Array(24 + c.length);
      out.set(nonce);
      out.set(c, 24);
      return out;
    },
    open: (box, ad) => {
      try {
        return crypto_aead_xchacha20poly1305_ietf_decrypt(null, box.slice(24), ad, box.slice(0, 24), vaultKey);
      } catch {
        return null;
      }
    },
  };
}

async function loadOrCreate(name: string, create: () => Uint8Array): Promise<Uint8Array> {
  const saved = await SecureStore.getItemAsync(name);
  const bytes = saved ? fromBase64(saved) : null;
  if (bytes) return bytes;
  const fresh = create();
  await SecureStore.setItemAsync(name, toBase64(fresh));
  return fresh;
}

/** Identité de l'appareil d'essai, créée au premier usage puis gardée. */
export async function testIdentity(): Promise<TestIdentity> {
  const secretKey = await loadOrCreate(SIGN_KEY, () => crypto_sign_keypair().privateKey);
  const vaultKey = await loadVaultKey();
  // Clé secrète Ed25519 de libsodium = graine (32 octets) + clé publique (32 octets).
  return { deviceId: toBase64Url(secretKey.slice(32)), secretKey, crypto: sodiumEnvelopeCrypto(secretKey, vaultKey) };
}

/** Le téléphone signe-t-il le vecteur partagé exactement comme le relais (Node.js) ? */
export function sharedVectorSignature(seedHex: string, data: Uint8Array): string {
  const seed = Uint8Array.from(seedHex.match(/../g)!.map((h) => parseInt(h, 16)));
  return toBase64(crypto_sign_detached(data, crypto_sign_seed_keypair(seed).privateKey));
}

/** Clé de coffre de l'appareil d'essai (créée si besoin). */
export async function loadVaultKey(): Promise<Uint8Array> {
  return loadOrCreate(VAULT_KEY, () => randombytes_buf(32));
}

/** Remplace la clé de coffre d'essai par celle reçue d'un autre appareil (appairage). */
export async function replaceVaultKey(key: Uint8Array): Promise<void> {
  await SecureStore.setItemAsync(VAULT_KEY, toBase64(key));
}

/** « Effacer toutes les données » : oublie les clés et l'adresse des bancs de synchronisation. */
export async function forgetTestKeys(): Promise<void> {
  for (const k of [SIGN_KEY, VAULT_KEY, RELAY_ADDRESS_KEY]) await SecureStore.deleteItemAsync(k);
}
