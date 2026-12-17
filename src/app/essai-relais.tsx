// Banc d'essai du lot 7.0 : relais sur le mini PC via Tailscale (étude, sections 4, 7 et 14).
// N'existe que dans l'app « Sillon (essai) ». Contenu fictif, chiffré sur l'appareil avant l'envoi.
import * as SecureStore from 'expo-secure-store';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';
import { randombytes_buf } from 'react-native-libsodium';

import { errorText } from '@/backup/folder';
import { BenchButton, BenchScreen, LogView, P } from '@/components/Bench';
import { useLog } from '@/components/useLog';
import { makeFakeText } from '@/sync/essai/__fixtures__/fakeText';
import { NETWORK_BENCHES } from '@/sync/essai/buildFlags';
import { RelayClient, relayUrl, type ClientEvent } from '@/sync/essai/clientRelais';
import { randomId, SHARED_VECTOR, signedBytes, type Envelope } from '@/sync/essai/envelope';
import { sharedVectorSignature, testIdentity } from '@/sync/essai/sodiumCrypto';
import { ms, stats } from '@/sync/essai/yjsBench';
import { colors } from '@/theme';
import { t } from '@/texts/fr';

const ADDRESS_KEY = 'essai-synchro-adresse';
const STREAM_INTERVAL_MS = 2000;
const ECHO = 'echo';
const REPLY = 'repo';

const fakeUpdate = () => new TextEncoder().encode(makeFakeText(1000));
const summary = (label: string, values: number[]) => {
  const s = stats(values);
  return `${label} : médiane ${ms(s.p50)} ms, 95 % sous ${ms(s.p95)} ms, pire ${ms(s.max)} ms (${values.length} mesures)`;
};

export default function RelayBench() {
  const { lines, add, clear } = useLog();
  const [address, setAddress] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState('déconnecté');
  const [counts, setCounts] = useState({ sent: 0, acked: 0, reconnects: 0 });
  const [echo, setEcho] = useState(false);
  const [stream, setStream] = useState(false);
  const [active, setActive] = useState(false);
  const client = useRef<RelayClient | null>(null);
  const echoRef = useRef(false);
  const replies = useRef(new Map<string, () => void>());
  const pulled = useRef(0);

  useEffect(() => {
    SecureStore.getItemAsync(ADDRESS_KEY).then((a) => a && setAddress(a));
    return () => client.current?.stop();
  }, []);

  useEffect(() => {
    echoRef.current = echo;
  }, [echo]);

  const onEvent = (e: ClientEvent) => {
    switch (e.type) {
      case 'status':
        setState(e.status);
        break;
      case 'welcome':
        if (e.reconnectMs === null) add(`Connecté. Dernier numéro rangé par le relais : ${e.lastSeq}`);
        else {
          add(`Reconnecté après ${(e.reconnectMs / 1000).toFixed(1)} s de coupure (dernier numéro rangé : ${e.lastSeq})`);
          setCounts((c) => ({ ...c, reconnects: c.reconnects + 1 }));
        }
        break;
      case 'closed':
        add(`Connexion fermée (code ${e.code}${e.reason ? ` : ${e.reason}` : ''})`);
        break;
      case 'refused':
        add(`Refusé par le relais : ${e.reason} (numéro ${e.seq ?? '?'})`);
        break;
      case 'synced':
        add(`Rattrapage : ${pulled.current} messages reçus des autres appareils`);
        pulled.current = 0;
        break;
      case 'message':
        onMessage(e.env);
        break;
    }
  };

  const onMessage = (env: Envelope) => {
    pulled.current++;
    if (env.docId.startsWith(REPLY)) replies.current.get(env.docId.slice(REPLY.length))?.();
    else if (echoRef.current && env.docId.startsWith(ECHO)) send(REPLY + env.docId.slice(ECHO.length));
  };

  const send = (docId: string) => {
    setCounts((c) => ({ ...c, sent: c.sent + 1 }));
    return client.current!.push(docId, fakeUpdate()).then((delay) => {
      setCounts((c) => ({ ...c, acked: c.acked + 1 }));
      return delay;
    });
  };

  const connect = async () => {
    const url = relayUrl(address);
    if (!url) return add(t.relayBench.badAddress);
    await SecureStore.setItemAsync(ADDRESS_KEY, address.trim());
    const id = await testIdentity();
    add(`Appareil d’essai : ${id.deviceId.slice(0, 8)}…`);
    client.current?.stop();
    client.current = new RelayClient(url, id, onEvent, code.trim() || undefined);
    client.current.start();
    setActive(true);
    setCode('');
  };

  const disconnect = () => {
    setStream(false);
    client.current?.stop();
    client.current = null;
    setActive(false);
  };

  const checkShared = () => {
    const sig = sharedVectorSignature(SHARED_VECTOR.seed, signedBytes(SHARED_VECTOR.head, SHARED_VECTOR.payload));
    add(`Signature identique à celle du relais (Node.js) : ${sig === SHARED_VECTOR.sig ? 'oui' : 'NON (problème !)'}`);
  };

  const measure = async () => {
    const c = client.current;
    if (!c?.connected) return add('Connecte-toi d’abord.');
    setBusy(true);
    try {
      const pings: number[] = [];
      for (let i = 0; i < 50; i++) {
        const p = await c.ping();
        if (p !== null) pings.push(p);
      }
      add(summary('Ping jusqu’au relais', pings));
      const acks: number[] = [];
      const doc = randomId(randombytes_buf, 'doc');
      for (let i = 0; i < 50; i++) acks.push(await send(doc));
      add(summary('Envoi chiffré de 1 Kio jusqu’à l’accusé du relais', acks));
    } catch (e) {
      add(`ÉCHEC ${errorText(e)}`);
    }
    setBusy(false);
  };

  const roundTrip = async () => {
    if (!client.current?.connected) return add('Connecte-toi d’abord.');
    setBusy(true);
    const times: number[] = [];
    let lost = 0;
    for (let i = 0; i < 20; i++) {
      const key = randomId(randombytes_buf);
      const t0 = Date.now();
      const ok = await new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => resolve(false), 10_000);
        replies.current.set(key, () => {
          clearTimeout(timer);
          resolve(true);
        });
        send(ECHO + key);
      });
      replies.current.delete(key);
      if (ok) times.push(Date.now() - t0);
      else lost++;
    }
    add(summary('Aller-retour téléphone → relais → autre appareil → relais → téléphone', times));
    if (lost) add(`${lost} essais sans réponse en 10 s (l’autre appareil est-il en mode écho ?)`);
    setBusy(false);
  };

  // Envoi continu : pour les essais de coupure (mode avion, Wi-Fi → 4G, relais redémarré).
  useEffect(() => {
    if (!stream) return;
    const doc = randomId(randombytes_buf, 'doc');
    const timer = setInterval(() => client.current && send(doc), STREAM_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [stream]);

  const pullAll = () => {
    pulled.current = 0;
    client.current?.pull({});
  };

  if (!NETWORK_BENCHES) return null;
  const connected = state === 'connecté';
  return (
    <BenchScreen>
      <P>{t.relayBench.intro}</P>
      <TextInput
        value={address}
        onChangeText={setAddress}
        placeholder={t.relayBench.address}
        accessibilityLabel={t.relayBench.address}
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.input}
      />
      <TextInput
        value={code}
        onChangeText={setCode}
        placeholder={t.relayBench.code}
        accessibilityLabel={t.relayBench.code}
        keyboardType="number-pad"
        style={styles.input}
      />
      <P>{t.relayBench.status(state, counts.sent, counts.acked, counts.sent - counts.acked, counts.reconnects)}</P>
      {active ? (
        <BenchButton label={t.relayBench.disconnect} onPress={disconnect} />
      ) : (
        <BenchButton label={t.relayBench.connect} onPress={connect} />
      )}
      <BenchButton label={t.relayBench.shared} onPress={checkShared} />
      <BenchButton label={t.relayBench.latency} onPress={measure} disabled={busy || !connected} />
      <BenchButton label={echo ? t.relayBench.echoOn : t.relayBench.echoOff} onPress={() => setEcho(!echo)} />
      <BenchButton label={t.relayBench.roundTrip} onPress={roundTrip} disabled={busy || !connected} />
      <BenchButton label={stream ? t.relayBench.streamOn : t.relayBench.streamOff} onPress={() => setStream(!stream)} disabled={!active} />
      <BenchButton label={t.relayBench.pullAll} onPress={pullAll} disabled={!connected} />
      <BenchButton label={t.common.clearLog} onPress={clear} />
      <LogView lines={lines} />
    </BenchScreen>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.inkMuted, borderRadius: 10, paddingHorizontal: 12, fontSize: 16 },
});
