// Banc d'essai du lot 4 (étape 1) : modèle de rédaction LFM2.5 sur le S21, avec des notes FICTIVES.
// Mesure le chargement, la vitesse et la qualité des réponses, et vérifie que la recherche par le
// sens donne toujours les mêmes vecteurs après usage du modèle de rédaction.
import { Fragment, useState } from 'react';

import { embed, loadEmbedder, needsAppRestart, releaseEmbedder } from '@/ai/embedder';
import { installedModel } from '@/ai/embeddingModel';
import { deleteModel, importModel, listModels, type StoredModel } from '@/ai/modelStore';
import { EMBEDDING_MODEL, WRITER_ENGINE, WRITER_MODEL } from '@/ai/settings';
import { cosine } from '@/ai/similarity';
import { generate, loadWriter, releaseWriter, type LoadedWriter } from '@/ai/writer';
import { benchTasks } from '@/ai/writerBench';
import { errorText } from '@/backup/folder';
import { BenchButton, BenchScreen, LogView, P } from '@/components/Bench';
import { useLog } from '@/components/useLog';
import { t } from '@/texts/fr';

const mo = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(0)} Mo`;
const pause = () => new Promise((r) => setTimeout(r, 50));
const writers = () => listModels().filter((m) => m.name.toLowerCase().includes(WRITER_MODEL.match));
const SENTENCE = 'title: none | text: Semer les tomates en godets fin mars, repiquer en mai après les gelées.';

export default function WriterBench() {
  const { lines, add, clear } = useLog();
  const [models, setModels] = useState<StoredModel[]>(writers);
  const [busy, setBusy] = useState(false);

  const guard = (fn: () => Promise<void>) => async () => {
    setBusy(true);
    await pause();
    try {
      await fn();
    } catch (e) {
      add(`ÉCHEC ${errorText(e)}`);
    }
    setModels(writers());
    setBusy(false);
  };

  const doImport = guard(async () => {
    add('Import : choisis le fichier LFM2.5 (.gguf)…');
    const res = await importModel();
    if (res.kind === 'installed') {
      add(`Import OK : ${res.model.name}, ${mo(res.model.sizeBytes)} (${res.model.sizeBytes} octets)`);
      add(`SHA-256 : ${res.sha256} (calculée en ${res.hashMs} ms)`);
      if (!res.model.name.toLowerCase().includes(WRITER_MODEL.match)) add('Attention : ce nom ne ressemble pas à un fichier LFM2.5.');
    } else add(res.kind === 'refused' ? `Import refusé : ${res.reason}` : 'Import annulé');
  });

  const measure = (model: StoredModel) =>
    guard(async () => {
      add(`Mesure : ${model.name} (${mo(model.sizeBytes)}), ${WRITER_ENGINE.threads} cœurs, contexte ${WRITER_ENGINE.contextTokens} jetons`);
      let w: LoadedWriter | null = null;
      try {
        w = await loadWriter(model.uri);
        add(`  chargement : ${w.loadMs} ms ; ${w.description}`);
        let ok = 0;
        const speeds: number[] = [];
        for (const task of benchTasks()) {
          await pause();
          const g = await generate(w, task.messages);
          const c = task.check(g.text);
          if (c.ok) ok++;
          speeds.push(g.tokensPerSecond);
          add(`— ${task.label} : ${c.ok ? 'OK' : 'NON'} (${c.detail})`);
          add(`  ${g.ms} ms ; lecture ${g.promptTokens} jetons à ${g.promptPerSecond.toFixed(0)}/s ; rédaction ${g.answerTokens} jetons à ${g.tokensPerSecond.toFixed(1)}/s`);
          add(`  « ${g.text.replace(/\n/g, ' / ')} »`);
        }
        const sorted = [...speeds].sort((a, b) => a - b);
        add(`Bilan : ${ok} réponses justes sur ${speeds.length} ; rédaction médiane ${sorted[Math.floor(sorted.length / 2)].toFixed(1)} jetons/s`);
      } finally {
        await releaseWriter(w);
        add('  modèle libéré');
      }
    });

  const coexist = (model: StoredModel) =>
    guard(async () => {
      const emb = installedModel();
      if (!emb) return add('Cohabitation : le modèle de la recherche par le sens n’est pas installé (Compte > Recherche par le sens).');
      if (needsAppRestart(emb.uri)) return add(t.embeddings.restart);
      const vectorOf = async () => {
        const e = await loadEmbedder(emb.uri);
        try {
          return (await embed({ ...e, dimension: EMBEDDING_MODEL.dimension }, SENTENCE)).vector;
        } finally {
          await releaseEmbedder(e);
        }
      };
      const before = await vectorOf();
      add(`Cohabitation : vecteur avant, ${before.length} nombres`);
      const w = await loadWriter(model.uri);
      try {
        const g = await generate(w, benchTasks()[0].messages);
        add(`  rédaction faite (${g.answerTokens} jetons)`);
      } finally {
        await releaseWriter(w);
      }
      const after = await vectorOf();
      const same = after.length === before.length ? cosine(before, after) : 0;
      add(`  vecteur après, ${after.length} nombres ; ressemblance avec l’avant : ${same.toFixed(6)}`);
      add(after.length === EMBEDDING_MODEL.dimension && same > 0.9999 ? 'Cohabitation : OK, la recherche par le sens n’est pas touchée.' : 'Cohabitation : NON, vecteurs différents.');
    });

  return (
    <BenchScreen>
      <P>{t.writerBench.intro}</P>
      <BenchButton label={t.writerBench.import} onPress={doImport} disabled={busy} />
      {models.length === 0 && <P>{t.writerBench.none}</P>}
      {models.map((m) => (
        <Fragment key={m.uri}>
          <BenchButton label={t.writerBench.run(m.name)} onPress={measure(m)} disabled={busy} />
          <BenchButton label={t.writerBench.coexist} onPress={coexist(m)} disabled={busy} />
          <BenchButton
            label={t.writerBench.remove}
            onPress={() => {
              deleteModel(m);
              setModels(writers());
              add(`Supprimé : ${m.name}`);
            }}
            disabled={busy}
          />
        </Fragment>
      ))}
      <BenchButton label={t.common.clearLog} onPress={clear} disabled={busy} />
      <LogView lines={lines} />
    </BenchScreen>
  );
}

