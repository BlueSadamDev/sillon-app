// Banc d'essai du lot 7.0 : appairage de deux appareils par QR code (étude, section 5.3).
// Présent seulement dans « Sillon (essai) » : c'est le seul APK qui garde la permission caméra.
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  crypto_box_keypair,
  crypto_box_seal,
  crypto_box_seal_open,
  crypto_generichash,
  randombytes_buf,
} from 'react-native-libsodium';

import { errorText } from '@/backup/folder';
import { BenchButton, BenchScreen, LogView, P } from '@/components/Bench';
import { QrCode, qrInfo } from '@/components/QrCode';
import { useLog } from '@/components/useLog';
import { NETWORK_BENCHES } from '@/sync/essai/buildFlags';
import { fromBase64, randomId, toBase64Url } from '@/sync/essai/envelope';
import {
  acceptText,
  fingerprint,
  joinText,
  parseAccept,
  parseJoin,
  verificationWords,
  type JoinCode,
} from '@/sync/essai/pairing';
import { loadVaultKey, replaceVaultKey, testIdentity } from '@/sync/essai/sodiumCrypto';
import { t } from '@/texts/fr';

const hash16 = (data: Uint8Array) => crypto_generichash(16, data, null);

type Step =
  | { kind: 'choose' }
  | { kind: 'new'; join: JoinCode; boxSecret: Uint8Array }
  | { kind: 'old'; qr: string; words: string[]; fp: string }
  | { kind: 'confirm'; words: string[]; fp: string; vault: Uint8Array }
  | { kind: 'done' };

export default function PairingBench() {
  const { lines, add, clear } = useLog();
  const [permission, requestPermission] = useCameraPermissions();
  const [step, setStep] = useState<Step>({ kind: 'choose' });
  const [scanning, setScanning] = useState(false);
  const scanStart = useRef(0);
  const scanned = useRef(false);

  if (!NETWORK_BENCHES) return null;

  const describeQr = (label: string, text: string) => {
    const { size, version } = qrInfo(text);
    add(`${label} : ${text.length} caractères, QR version ${version} (${size}×${size} points)`);
  };

  const startNew = async () => {
    try {
      const me = await testIdentity();
      const box = crypto_box_keypair();
      const join = { sign: me.deviceId, box: toBase64Url(box.publicKey), pairingId: randomId(randombytes_buf) };
      describeQr('Code « rejoindre »', joinText(join));
      setStep({ kind: 'new', join, boxSecret: box.privateKey });
    } catch (e) {
      add(`ÉCHEC ${errorText(e)}`);
    }
  };

  const startOld = () => setStep({ kind: 'old', qr: '', words: [], fp: '' });

  const openCamera = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        add(t.pairingBench.cameraRefused);
        return;
      }
    }
    scanned.current = false;
    scanStart.current = performance.now();
    setScanning(true);
  };

  const onOldScan = async (data: string) => {
    const join = parseJoin(data);
    if (!join) return add('Code refusé : ce n’est pas un code « rejoindre » de Sillon (essai).');
    const me = await testIdentity();
    const box = fromBase64(join.box);
    if (!box) return add('Code refusé : clé de boîte illisible.');
    const vault = await loadVaultKey();
    const sealedVault = toBase64Url(crypto_box_seal(vault, box));
    const qr = acceptText({ sign: me.deviceId, pairingId: join.pairingId, sealedVault });
    describeQr('Code « réponse »', qr);
    setStep({
      kind: 'old',
      qr,
      words: verificationWords(me.deviceId, join.sign, join.pairingId, hash16),
      fp: fingerprint(vault, hash16),
    });
  };

  const onNewScan = (data: string, s: Extract<Step, { kind: 'new' }>) => {
    const accept = parseAccept(data);
    if (!accept) return add('Code refusé : ce n’est pas un code « réponse » de Sillon (essai).');
    if (accept.pairingId !== s.join.pairingId) return add('Code refusé : il répond à un autre appairage.');
    const sealed = fromBase64(accept.sealedVault);
    const boxPublic = fromBase64(s.join.box);
    let vault: Uint8Array | null = null;
    try {
      vault = sealed && boxPublic ? crypto_box_seal_open(sealed, boxPublic, s.boxSecret) : null;
    } catch {
      vault = null;
    }
    if (!vault || vault.length !== 32) return add('Code refusé : la clé scellée ne s’ouvre pas.');
    setStep({
      kind: 'confirm',
      vault,
      words: verificationWords(s.join.sign, accept.sign, s.join.pairingId, hash16),
      fp: fingerprint(vault, hash16),
    });
  };

  const onScanned = ({ data }: { data: string }) => {
    if (scanned.current) return;
    scanned.current = true;
    setScanning(false);
    add(`Code lu en ${((performance.now() - scanStart.current) / 1000).toFixed(1)} s`);
    const s = step;
    Promise.resolve(s.kind === 'new' ? onNewScan(data, s) : onOldScan(data)).catch((e) => add(`ÉCHEC ${errorText(e)}`));
  };

  const keep = async (vault: Uint8Array) => {
    await replaceVaultKey(vault);
    add('Clé de coffre reçue et gardée : les deux appareils peuvent maintenant se lire.');
    setStep({ kind: 'done' });
  };

  const camera = scanning && (
    <View style={styles.camera}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={onScanned}
      />
    </View>
  );

  const scanButtons = (
    <>
      {scanning ? (
        <BenchButton label={t.pairingBench.stopScan} onPress={() => setScanning(false)} />
      ) : (
        <BenchButton label={permission?.granted ? t.pairingBench.scan : t.pairingBench.askCamera} onPress={openCamera} />
      )}
      {camera}
    </>
  );

  const words = (list: string[], fp: string) => (
    <>
      <P>{t.pairingBench.words}</P>
      <Text style={styles.words}>{list.join(' · ')}</Text>
      <P>{t.pairingBench.fingerprint(fp)}</P>
    </>
  );

  return (
    <BenchScreen>
      <P>{t.pairingBench.intro}</P>
      {step.kind === 'choose' && (
        <>
          <BenchButton label={t.pairingBench.roleNew} onPress={startNew} />
          <BenchButton label={t.pairingBench.roleOld} onPress={startOld} />
        </>
      )}
      {step.kind === 'new' && (
        <>
          <P>{t.pairingBench.showNew}</P>
          {!scanning && <QrCode text={joinText(step.join)} />}
          {scanButtons}
        </>
      )}
      {step.kind === 'old' && (
        <>
          {step.qr ? (
            <>
              {words(step.words, step.fp)}
              <P>{t.pairingBench.showOld}</P>
              <QrCode text={step.qr} />
            </>
          ) : (
            scanButtons
          )}
        </>
      )}
      {step.kind === 'confirm' && (
        <>
          {words(step.words, step.fp)}
          <BenchButton label={t.pairingBench.keep} onPress={() => keep(step.vault).catch((e) => add(`ÉCHEC ${errorText(e)}`))} />
          <BenchButton
            label={t.pairingBench.cancel}
            onPress={() => {
              add('Appairage annulé : la clé reçue est oubliée.');
              setStep({ kind: 'done' });
            }}
          />
        </>
      )}
      {step.kind !== 'choose' && (
        <BenchButton
          label={t.pairingBench.restart}
          onPress={() => {
            setScanning(false);
            setStep({ kind: 'choose' });
          }}
        />
      )}
      <BenchButton label={t.common.clearLog} onPress={clear} />
      <LogView lines={lines} />
    </BenchScreen>
  );
}

const styles = StyleSheet.create({
  camera: { height: 320, borderRadius: 10, overflow: 'hidden' },
  words: { fontSize: 22, fontWeight: '600', textAlign: 'center', color: '#1D1B17' },
});
