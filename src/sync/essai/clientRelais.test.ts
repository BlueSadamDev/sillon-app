/// <reference types="node" />
// Test de bout en bout du lot 7.0 : le client de l'app contre le VRAI relais (server/), lancé sur
// l'ordinateur. Deux faux appareils, contenu fictif chiffré, coupure et redémarrage du relais.
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { spawn, execFileSync, type ChildProcess } from 'child_process';
import { generateKeyPairSync, randomBytes, sign } from 'crypto';
import { existsSync, mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import WebSocketImpl from 'ws';

import { RelayClient, relayUrl, type ClientEvent } from './clientRelais';
import { openEnvelope, type Envelope, type EnvelopeCrypto } from './envelope';
import type { TestIdentity } from './sodiumCrypto';

jest.mock('./sodiumCrypto', () => ({}));
jest.setTimeout(30_000);
(globalThis as { WebSocket?: unknown }).WebSocket = WebSocketImpl;

const SERVER = join(__dirname, '..', '..', '..', 'server');
const dir = mkdtempSync(join(tmpdir(), 'sillon-relais-'));
const env = { ...process.env, RELAIS_DB: join(dir, 'relais.db'), RELAIS_PORT: String(20000 + (process.pid % 20000)) };
const url = `ws://127.0.0.1:${env.RELAIS_PORT}`;
const vaultKey = new Uint8Array(randomBytes(32)); // partagée par les deux faux appareils (comme la clé de coffre)

function identity(): TestIdentity {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const deviceId = publicKey.export({ format: 'jwk' }).x!;
  const ad = (s: string) => new TextEncoder().encode(s);
  const crypto: EnvelopeCrypto = {
    sign: (data) => new Uint8Array(sign(null, data, privateKey)),
    seal: (plain, a) => {
      const nonce = new Uint8Array(randomBytes(24));
      const c = xchacha20poly1305(vaultKey, nonce, ad(a)).encrypt(plain);
      const out = new Uint8Array(24 + c.length);
      out.set(nonce);
      out.set(c, 24);
      return out;
    },
    open: (box, a) => {
      try {
        return xchacha20poly1305(vaultKey, box.slice(0, 24), ad(a)).decrypt(box.slice(24));
      } catch {
        return null;
      }
    },
  };
  return { deviceId, secretKey: new Uint8Array(0), crypto };
}

let relay: ChildProcess | null = null;
function startRelay(): Promise<void> {
  relay = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'src/main.ts'], { cwd: SERVER, env });
  return new Promise((resolve) => relay!.stdout!.on('data', (d) => String(d).includes('prêt') && resolve()));
}
function stopRelay(): Promise<void> {
  return new Promise((resolve) => {
    relay!.on('exit', () => resolve());
    relay!.kill('SIGTERM');
  });
}
const installCode = () =>
  execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', 'scripts/code.ts'], { cwd: SERVER, env })
    .toString()
    .match(/(\d{8})/)![1];

function watch(client: (on: (e: ClientEvent) => void) => RelayClient) {
  const events: ClientEvent[] = [];
  const waiters: { test: (e: ClientEvent) => boolean; resolve: (e: ClientEvent) => void }[] = [];
  const c = client((e) => {
    const i = waiters.findIndex((w) => w.test(e));
    if (i >= 0) waiters.splice(i, 1)[0].resolve(e);
    else events.push(e);
  });
  const until = (test: (e: ClientEvent) => boolean) =>
    new Promise<ClientEvent>((resolve) => {
      const found = events.find(test);
      if (found) {
        events.splice(events.indexOf(found), 1);
        resolve(found);
      } else waiters.push({ test, resolve });
    });
  return { c, events, until };
}

// Ce test lance le vrai relais : il faut ses dépendances (cd server && npm ci).
const relayInstalled = existsSync(join(SERVER, 'node_modules', 'ws'));
const describeRelay = relayInstalled ? describe : describe.skip;

it('n’accepte que l’adresse Tailscale du relais', () => {
  expect(relayUrl('minipc.reseau-fictif.ts.net:8443')).toBe(['wss', '://minipc.reseau-fictif.ts.net:8443'].join(''));
  expect(relayUrl('https://minipc.reseau-fictif.ts.net:8443/')).toBe(['wss', '://minipc.reseau-fictif.ts.net:8443'].join(''));
  expect(relayUrl('minipc.reseau-fictif.ts.net')).toBe(['wss', '://minipc.reseau-fictif.ts.net:443'].join(''));
  expect(relayUrl('exemple.com:8443')).toBeNull();
  expect(relayUrl('192.168.1.10:8443')).toBeNull();
  expect(relayUrl('minipc.ts.net.exemple.com')).toBeNull();
  expect(relayUrl(['http', '://minipc.reseau-fictif.ts.net'].join(''))).toBeNull();
});

describeRelay(`avec le vrai relais${relayInstalled ? '' : ' (ignoré : lancer « cd server && npm ci »)'}`, () => {
  beforeAll(startRelay);
  afterAll(async () => {
    if (relay && relay.exitCode === null) await stopRelay();
    rmSync(dir, { recursive: true, force: true });
  });

  it('refuse un appareil sans code d’installation', async () => {
    const w = watch((on) => new RelayClient(url, identity(), on));
    w.c.start();
    const closed = (await w.until((e) => e.type === 'closed')) as { code: number };
    w.c.stop();
    expect(closed.code).toBe(4003);
  });

  it('envoie, transmet chiffré, et rattrape après une coupure du relais', async () => {
    const phoneId = identity();
    const phone = watch((on) => new RelayClient(url, phoneId, on, installCode()));
    const tablet = watch((on) => new RelayClient(url, identity(), on, installCode()));
    phone.c.start();
    tablet.c.start();
    await phone.until((e) => e.type === 'welcome');
    await tablet.until((e) => e.type === 'welcome');

    expect(typeof (await phone.c.ping())).toBe('number');
    const text = (n: number) => new TextEncoder().encode(`Modification fictive ${n}`);
    for (let n = 1; n <= 3; n++) expect(typeof (await phone.c.push('doc-essai-0000000001', text(n)))).toBe('number');

    // La tablette reçoit en direct, et seule une clé de coffre permet de lire le contenu.
    const live = (await tablet.until((e) => e.type === 'message')) as { env: Envelope };
    expect(new TextDecoder().decode(openEnvelope(live.env, phoneId.crypto)!)).toBe('Modification fictive 1');
    expect(Buffer.from(live.env.payload, 'base64').includes(Buffer.from('fictive'))).toBe(false);

    // Coupure du relais : les modifications attendent dans la file, puis partent à la reconnexion.
    await stopRelay();
    await phone.until((e) => e.type === 'status' && e.status === 'coupé');
    const later = [phone.c.push('doc-essai-0000000001', text(4)), phone.c.push('doc-essai-0000000001', text(5))];
    expect(phone.c.pending).toBe(2);
    await startRelay();
    const back = (await phone.until((e) => e.type === 'welcome')) as { lastSeq: number; reconnectMs: number | null };
    expect(back.lastSeq).toBe(3);
    expect(back.reconnectMs).not.toBeNull();
    await Promise.all(later);
    expect(phone.c.pending).toBe(0);

    // Rattrapage : un troisième appareil, arrivé après coup, reçoit 1 à 5, dans l'ordre.
    const late = watch((on) => new RelayClient(url, identity(), on, installCode()));
    late.c.start();
    await late.until((e) => e.type === 'welcome');
    late.c.pull({});
    await late.until((e) => e.type === 'synced');
    const seqs = late.events.filter((e) => e.type === 'message').map((e) => (e as { env: Envelope }).env.seq);
    expect(seqs).toEqual([1, 2, 3, 4, 5]);
    late.c.stop();

    phone.c.stop();
    tablet.c.stop();
  });
});
