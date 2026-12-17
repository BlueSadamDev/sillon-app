// Lot 7a (banc d'essai) : synchronisation en tâche de fond et batterie (étude, section 7.2).
// Android réveille Sillon de temps en temps (au plus toutes les 15 minutes). La tâche se connecte au
// relais, mesure un aller-retour, envoie un petit message chiffré (octets au hasard, aucune note),
// puis se déconnecte. Le journal ne garde que des heures, des durées et un résultat : aucun contenu.
// Ce fichier doit être importé au démarrage de l'app (src/app/_layout.tsx) : Android peut lancer la
// tâche sans ouvrir d'écran.
import * as BackgroundTask from 'expo-background-task';
import { File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';
import * as TaskManager from 'expo-task-manager';
import { randombytes_buf } from 'react-native-libsodium';

import { RelayClient, relayUrl } from './clientRelais';
import { randomId } from './envelope';
import { forgetTestKeys, RELAY_ADDRESS_KEY, testIdentity } from './sodiumCrypto';

export const BACKGROUND_SYNC_TASK = 'sillon-essai-synchro-fond';
/** Intervalle demandé à Android, en minutes (15 = le minimum permis). */
export const BACKGROUND_SYNC_INTERVAL_MIN = 15;
const TIMEOUT_MS = 25_000;
const KEEP = 500;

export type BackgroundEntry = {
  at: number;
  /** Durée totale de l'échange, en ms. */
  ms: number;
  result: 'ok' | 'pas-adresse' | 'injoignable' | 'erreur';
  /** Aller-retour jusqu'au relais, en ms. */
  ping: number | null;
  /** Délai jusqu'à l'accusé du message envoyé, en ms. */
  ack: number | null;
};

const journal = () => new File(Paths.document, 'essai-synchro-fond.json');

export async function readJournal(): Promise<BackgroundEntry[]> {
  try {
    const f = journal();
    return f.exists ? (JSON.parse(await f.text()) as BackgroundEntry[]) : [];
  } catch {
    return [];
  }
}

async function append(entry: BackgroundEntry) {
  const list = [...(await readJournal()), entry].slice(-KEEP);
  const f = journal();
  if (!f.exists) f.create();
  f.write(JSON.stringify(list));
}

export function clearJournal() {
  const f = journal();
  if (f.exists) f.delete();
}

const withTimeout = <T,>(p: Promise<T>, fallback: T) =>
  Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), TIMEOUT_MS))]);

/** Un échange avec le relais, comme le ferait la tâche de fond. Aussi utilisable depuis l'écran. */
export async function backgroundExchange(origin: 'fond' | 'écran'): Promise<BackgroundEntry> {
  const start = Date.now();
  const done = (result: BackgroundEntry['result'], ping: number | null = null, ack: number | null = null) => {
    const entry = { at: start, ms: Date.now() - start, result, ping, ack };
    return append(entry).then(() => entry);
  };
  const url = relayUrl((await SecureStore.getItemAsync(RELAY_ADDRESS_KEY)) ?? '');
  if (!url) return done('pas-adresse');
  let client: RelayClient | null = null;
  try {
    const id = await testIdentity();
    let welcome!: () => void;
    const connected = new Promise<boolean>((r) => (welcome = () => r(true)));
    client = new RelayClient(url, id, (e) => e.type === 'welcome' && welcome());
    client.start();
    if (!(await withTimeout(connected, false))) return done('injoignable');
    const ping = await client.ping();
    const ack = await withTimeout(client.push(randomId(randombytes_buf, origin === 'fond' ? 'fond' : 'main'), randombytes_buf(64)), null as number | null);
    return done(ack === null ? 'injoignable' : 'ok', ping, ack);
  } catch {
    return done('erreur');
  } finally {
    client?.stop();
  }
}

TaskManager.defineTask(BACKGROUND_SYNC_TASK, async () => {
  const entry = await backgroundExchange('fond');
  return entry.result === 'ok' ? BackgroundTask.BackgroundTaskResult.Success : BackgroundTask.BackgroundTaskResult.Failed;
});

export async function isBackgroundSyncOn(): Promise<boolean> {
  try {
    return await TaskManager.isTaskRegisteredAsync(BACKGROUND_SYNC_TASK);
  } catch {
    return false;
  }
}

export async function setBackgroundSync(on: boolean): Promise<void> {
  if (on) await BackgroundTask.registerTaskAsync(BACKGROUND_SYNC_TASK, { minimumInterval: BACKGROUND_SYNC_INTERVAL_MIN });
  else if (await isBackgroundSyncOn()) await BackgroundTask.unregisterTaskAsync(BACKGROUND_SYNC_TASK);
}

/** Résumé du journal : nombre de réveils, écart entre deux réveils, réussite, durée. */
export function summarize(list: BackgroundEntry[]): string[] {
  if (list.length === 0) return ['Aucun réveil enregistré pour l’instant.'];
  const median = (xs: number[]) => {
    const s = [...xs].sort((a, b) => a - b);
    return s.length ? s[Math.floor(s.length / 2)] : null;
  };
  const gaps = list.slice(1).map((e, i) => (e.at - list[i].at) / 60_000);
  const ok = list.filter((e) => e.result === 'ok');
  const fmt = (n: number | null, unit: string) => (n === null ? '–' : `${Math.round(n)} ${unit}`);
  const day = (ts: number) => new Date(ts).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
  return [
    `${list.length} réveils du ${day(list[0].at)} au ${day(list[list.length - 1].at)}`,
    `Écart entre deux réveils : médiane ${fmt(median(gaps), 'min')}, plus long ${fmt(gaps.length ? Math.max(...gaps) : null, 'min')}`,
    `Réussis : ${ok.length} sur ${list.length} (${list.filter((e) => e.result === 'injoignable').length} relais injoignable, ${list.filter((e) => e.result === 'erreur').length} erreur)`,
    `Durée d’un échange réussi : médiane ${fmt(median(ok.map((e) => e.ms)), 'ms')}`,
    `Aller-retour jusqu’au relais : médiane ${fmt(median(ok.flatMap((e) => (e.ping === null ? [] : [e.ping]))), 'ms')}`,
  ];
}

/** « Effacer toutes les données » : arrête la tâche de fond d'essai, efface son journal et les clés d'essai. */
export async function forgetSyncBenches(): Promise<void> {
  try {
    await setBackgroundSync(false);
  } catch {
    // rien à retirer
  }
  clearJournal();
  await forgetTestKeys();
}
