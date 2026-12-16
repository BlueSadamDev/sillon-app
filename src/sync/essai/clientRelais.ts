// Lot 7.0 (banc d'essai) : client du relais prototype.
// SEUL fichier de l'app autorisé à ouvrir une connexion réseau (voir src/privacy.test.ts).
// - n'accepte que l'adresse Tailscale du relais (nom en .ts.net, connexion chiffrée TLS) ;
// - n'est utilisé que par l'app « Sillon (essai) » : l'APK de production n'a pas la permission Internet ;
// - n'envoie que des enveloppes au contenu chiffré sur l'appareil (voir envelope.ts).
import { seal, toBase64, type Envelope, type Head } from './envelope';
import type { TestIdentity } from './sodiumCrypto';

/** Délais entre deux tentatives de reconnexion (secondes), puis le dernier en boucle. */
export const RECONNECT_DELAYS_S = [1, 2, 5, 10, 30];

/**
 * Vérifie l'adresse saisie et renvoie l'adresse WebSocket chiffrée du relais, ou null.
 * Accepte « nom.reseau.ts.net:8443 », avec ou sans le préfixe « https » devant.
 */
export function relayUrl(input: string): string | null {
  const m = input
    .trim()
    .toLowerCase()
    .match(/^(?:(?:https|wss):\/\/)?([a-z0-9-]+(?:\.[a-z0-9-]+)*\.ts\.net)(?::(\d{1,5}))?\/?$/);
  if (!m) return null;
  const port = m[2] ? Number(m[2]) : 443;
  if (port < 1 || port > 65535) return null;
  return ['wss', '://', m[1], ':', String(port)].join('');
}

export type ClientEvent =
  | { type: 'status'; status: 'connexion' | 'connecté' | 'coupé' | 'arrêté' }
  | { type: 'welcome'; lastSeq: number; reconnectMs: number | null }
  | { type: 'closed'; code: number; reason: string }
  | { type: 'message'; env: Envelope }
  | { type: 'refused'; seq: number | null; reason: string }
  | { type: 'synced'; count: number };

type Outgoing = { docId: string; plain: Uint8Array; env: Envelope | null; queuedAt: number; resolve: (ms: number) => void };

export class RelayClient {
  private ws: WebSocket | null = null;
  private stopped = false;
  private attempt = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private lostAt: number | null = null;
  private seq: number | null = null;
  private outbox: Outgoing[] = [];
  private pings = new Map<number, { at: number; resolve: (ms: number | null) => void; timer: ReturnType<typeof setTimeout> }>();
  private nextPing = 1;
  connected = false;

  constructor(
    private readonly url: string,
    private readonly id: TestIdentity,
    private readonly onEvent: (e: ClientEvent) => void,
    private installCode?: string,
  ) {}

  get pending(): number {
    return this.outbox.length;
  }

  start() {
    this.stopped = false;
    this.open();
  }

  stop() {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.ws?.close(1000, 'arrêt');
    this.ws = null;
    this.connected = false;
    this.onEvent({ type: 'status', status: 'arrêté' });
  }

  private open() {
    this.onEvent({ type: 'status', status: 'connexion' });
    const ws = new WebSocket(this.url);
    this.ws = ws;
    ws.onmessage = (e) => this.receive(ws, String(e.data));
    // Relais injoignable : rien à faire ici, la fermeture qui suit déclenche la reconnexion.
    ws.onerror = () => undefined;
    ws.onclose = (e) => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.connected = false;
      if (this.lostAt === null) this.lostAt = Date.now();
      this.onEvent({ type: 'closed', code: e.code, reason: e.reason });
      if (this.stopped) return;
      this.onEvent({ type: 'status', status: 'coupé' });
      const delay = RECONNECT_DELAYS_S[Math.min(this.attempt, RECONNECT_DELAYS_S.length - 1)];
      this.attempt++;
      this.timer = setTimeout(() => this.open(), delay * 1000);
    };
  }

  private send(msg: object) {
    if (this.ws && this.connected) this.ws.send(JSON.stringify(msg));
  }

  private receive(ws: WebSocket, text: string) {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(text);
    } catch {
      return;
    }
    switch (msg.t) {
      case 'challenge': {
        const nonce = String(msg.nonce);
        const sig = this.id.crypto.sign(new TextEncoder().encode(`sillon-relais-v0\nauth\n${nonce}`));
        ws.send(JSON.stringify({ t: 'hello', deviceId: this.id.deviceId, sig: toBase64(sig), installCode: this.installCode }));
        return;
      }
      case 'welcome': {
        this.installCode = undefined;
        this.connected = true;
        this.attempt = 0;
        const lastSeq = Number(msg.lastSeq);
        const reconnectMs = this.lostAt === null ? null : Date.now() - this.lostAt;
        this.lostAt = null;
        // Messages déjà rangés par le relais (accusé perdu pendant la coupure) : considérés comme reçus.
        this.outbox = this.outbox.filter((o) => {
          if (o.env && o.env.seq <= lastSeq) {
            o.resolve(Date.now() - o.queuedAt);
            return false;
          }
          return true;
        });
        if (this.seq === null || this.seq < lastSeq) this.seq = lastSeq;
        this.onEvent({ type: 'status', status: 'connecté' });
        this.onEvent({ type: 'welcome', lastSeq, reconnectMs });
        for (const o of this.outbox) this.transmit(o);
        return;
      }
      case 'ack': {
        const i = this.outbox.findIndex((o) => o.env?.seq === msg.seq);
        if (i >= 0) {
          const [o] = this.outbox.splice(i, 1);
          o.resolve(Date.now() - o.queuedAt);
        }
        return;
      }
      case 'refused':
        this.onEvent({ type: 'refused', seq: typeof msg.seq === 'number' ? msg.seq : null, reason: String(msg.reason) });
        return;
      case 'pong': {
        const p = this.pings.get(Number(msg.id));
        if (p) {
          this.pings.delete(Number(msg.id));
          clearTimeout(p.timer);
          p.resolve(Date.now() - p.at);
        }
        return;
      }
      case 'msg':
        this.onEvent({ type: 'message', env: msg.env as Envelope });
        return;
      case 'synced':
        this.onEvent({ type: 'synced', count: Number(msg.count) });
        return;
    }
  }

  private transmit(o: Outgoing) {
    if (!o.env) {
      const head: Head = { docId: o.docId, deviceId: this.id.deviceId, seq: ++this.seq!, epoch: 1, kind: 'update' };
      o.env = seal(head, o.plain, this.id.crypto);
    }
    this.send({ t: 'push', env: o.env });
  }

  /** Envoie un contenu (chiffré ici). Résout avec le délai jusqu'à l'accusé du relais, en ms. */
  push(docId: string, plain: Uint8Array): Promise<number> {
    return new Promise((resolve) => {
      const o: Outgoing = { docId, plain, env: null, queuedAt: Date.now(), resolve };
      this.outbox.push(o);
      if (this.connected) this.transmit(o);
    });
  }

  /** Aller-retour simple jusqu'au relais, en ms (null si pas de réponse en 10 s). */
  ping(): Promise<number | null> {
    return new Promise((resolve) => {
      if (!this.connected) return resolve(null);
      const id = this.nextPing++;
      const timer = setTimeout(() => {
        if (this.pings.delete(id)) resolve(null);
      }, 10_000);
      this.pings.set(id, { at: Date.now(), resolve, timer });
      this.send({ t: 'ping', id });
    });
  }

  /** Demande ce que les autres appareils ont envoyé depuis `known` (dernier numéro reçu de chacun). */
  pull(known: Record<string, number>) {
    this.send({ t: 'pull', known });
  }
}
