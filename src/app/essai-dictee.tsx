// Banc d'essai du lot 6 : modèles de transcription Whisper importés à la main, essayés sur des phrases
// FICTIVES lues à voix haute, et comparés à la dictée du clavier. Le son est effacé aussitôt transcrit.
import { requestRecordingPermissionsAsync, useAudioStream } from 'expo-audio';
import { File } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { deleteModel, importModel, listModels, type StoredModel } from '@/ai/modelStore';
import { generate, loadWriter, releaseWriter } from '@/ai/writer';
import { benchTasks } from '@/ai/writerBench';
import { installedWriter } from '@/ai/writerModel';
import { BenchButton, BenchScreen, LogView, P } from '@/components/Bench';
import { useLog } from '@/components/useLog';
import { PHRASES } from '@/dictation/__fixtures__/phrases';
import { isEnglishOnly, localUri, reason } from '@/dictation/files';
import { wordErrors } from '@/dictation/score';
import { DICTATION } from '@/dictation/settings';
import { loadWhisper, transcribe } from '@/dictation/whisper';
import { t } from '@/texts/fr';

const mo = (bytes: number) => `${(bytes / 1_000_000).toFixed(0)} Mo`;
const list = () => listModels(DICTATION.modelExtension);

export default function DictationBench() {
  const s = t.dictationBench;
  const { lines, add, clear } = useLog();
  const [models, setModels] = useState<StoredModel[]>(list);
  const [phrase, setPhrase] = useState(0);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [keyboard, setKeyboard] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopping = useRef(false);
  const { stream } = useAudioStream({ sampleRate: DICTATION.sampleRate, channels: DICTATION.channels, encoding: 'int16' });

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  /** Une action à la fois ; une erreur est écrite dans le journal. */
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      add(`ÉCHEC ${reason(e)}`);
    }
    setModels(list());
    setBusy(false);
  }

  const doImport = () =>
    run(async () => {
      add('Import : choisis un fichier ggml-….bin. La vérification prend quelques secondes…');
      const res = await importModel(undefined, DICTATION.modelExtension);
      if (res.kind === 'canceled') return add('Import annulé');
      if (res.kind === 'refused') return add(s.refused[res.reason]);
      add(`Import OK : ${res.model.name}, ${mo(res.model.sizeBytes)} ; SHA-256 ${res.sha256}`);
      if (isEnglishOnly(res.model.name)) add(s.englishOnly);
    });

  const start = () =>
    run(async () => {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) return add(s.denied);
      stopping.current = false;
      await stream.start();
      await stream.startFileRecordingAsync({ format: 'wav' });
      setRecording(true);
      timer.current = setTimeout(stop, DICTATION.maxRecordingMs);
    });

  /** Arrête le micro, transcrit avec chaque modèle (un seul chargé à la fois), puis efface le son. */
  function stop() {
    if (stopping.current) return;
    stopping.current = true;
    void run(transcribeRecording);
  }

  async function transcribeRecording() {
    if (timer.current) clearTimeout(timer.current);
    setRecording(false);
    let wav: string | null = null;
    try {
      const file = await stream.stopFileRecordingAsync();
      wav = localUri(file.uri);
      stream.stop();
      const said = PHRASES[phrase];
      add(`=== Phrase ${phrase + 1} : ${file.duration.toFixed(1)} s de son, ${file.sampleRate} Hz`);
      for (const model of list()) {
        // Un modèle en échec n'empêche pas d'essayer les suivants.
        let loaded;
        try {
          loaded = await loadWhisper(model.uri);
        } catch (e) {
          add(`${model.name} : ÉCHEC du chargement, ${reason(e)}`);
          continue;
        }
        const { context, loadMs } = loaded;
        try {
          const out = await transcribe(context, wav);
          const { errors, words } = wordErrors(said, out.text);
          add(`${model.name} : ${errors} faute(s) sur ${words} mots, ${(out.ms / 1000).toFixed(1)} s (chargement ${loadMs} ms)`);
          add(`  « ${out.text} »`);
        } catch (e) {
          add(`${model.name} : ÉCHEC, ${reason(e)}`);
        } finally {
          await context.release();
        }
      }
    } finally {
      stream.stop();
      if (wav) new File(wav).delete();
    }
  }

  function noteKeyboard() {
    const { errors, words } = wordErrors(PHRASES[phrase], keyboard);
    add(`Clavier, phrase ${phrase + 1} : ${errors} faute(s) sur ${words} mots`);
    add(`  « ${keyboard.trim()} »`);
    setKeyboard('');
  }

  const coexist = () =>
    run(async () => {
      const writer = installedWriter();
      const [model] = list().reverse();
      if (!writer || !model) return add(s.coexistMissing);
      add(`Cohabitation : ${model.name} et le modèle de rédaction chargés ensemble…`);
      const { context } = await loadWhisper(model.uri);
      try {
        const w = await loadWriter(writer.uri);
        try {
          const g = await generate(w, benchTasks()[0].messages);
          add(`Cohabitation : OK, rédaction faite (${g.answerTokens} jetons, ${g.tokensPerSecond.toFixed(1)} par seconde).`);
        } finally {
          await releaseWriter(w);
        }
      } finally {
        await context.release();
      }
    });

  return (
    <BenchScreen>
      <P>{s.intro}</P>
      <BenchButton label={s.import} onPress={doImport} disabled={busy || recording} />
      {models.map((m) => (
        <BenchButton
          key={m.name}
          label={s.remove(m.name, mo(m.sizeBytes))}
          onPress={() => {
            deleteModel(m);
            setModels(list());
            add(`${m.name} supprimé.`);
          }}
          disabled={busy || recording}
        />
      ))}
      <P>{s.read(phrase + 1, PHRASES.length)}</P>
      <P>{`« ${PHRASES[phrase]} »`}</P>
      {recording ? (
        <BenchButton label={s.stop} onPress={stop} />
      ) : (
        <BenchButton label={busy ? t.common.running : s.record} onPress={start} disabled={busy || models.length === 0} />
      )}
      <BenchButton label={s.next} onPress={() => setPhrase((phrase + 1) % PHRASES.length)} disabled={busy || recording} />
      <P>{s.keyboard}</P>
      <TextInput value={keyboard} onChangeText={setKeyboard} multiline accessibilityLabel={s.keyboard} style={styles.input} />
      <BenchButton label={s.noteKeyboard} onPress={noteKeyboard} disabled={keyboard.trim() === '' || busy} />
      <BenchButton label={s.coexist} onPress={coexist} disabled={busy || recording} />
      <BenchButton label={t.common.clearLog} onPress={clear} disabled={busy || recording} />
      <LogView lines={lines} />
    </BenchScreen>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 80, borderWidth: 1, borderColor: '#1D1B17', borderRadius: 10, padding: 10, fontSize: 16, color: '#1D1B17', textAlignVertical: 'top' },
});
