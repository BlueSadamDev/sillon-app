// Banc d'essai du lot 4 : modèles de rédaction (Luth, et Gemma 4 pour comparer), avec les vraies consignes
// et le vrai gardien, sur des notes FICTIVES. Mesure le chargement, la vitesse et la qualité, et vérifie que la recherche
// par le sens donne toujours les mêmes vecteurs après usage du modèle de rédaction.
import { useEffect, useState } from 'react';

import { embed, loadEmbedder, needsAppRestart, releaseEmbedder } from '@/ai/embedder';
import { installedModel } from '@/ai/embeddingModel';
import { COMPARED_MODEL, EMBEDDING_MODEL, WRITER_ENGINE, WRITER_MODEL } from '@/ai/settings';
import { cosine } from '@/ai/similarity';
import { generate, loadWriter, releaseWriter, type LoadedWriter } from '@/ai/writer';
import { deleteModel, importModel, listModels, type StoredModel } from '@/ai/modelStore';
import { benchTasks, compareTasks, isComparedModel, knownComparedVersion } from '@/ai/writerBench';
import { adoptExistingWriter, deleteWriterModel, importWriterModel, installedWriter, type InstalledWriter } from '@/ai/writerModel';
import { errorText } from '@/backup/folder';
import { BenchButton, BenchScreen, LogView, P } from '@/components/Bench';
import { useLog } from '@/components/useLog';
import { t } from '@/texts/fr';

const mo = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(0)} Mo`;
const pause = () => new Promise((r) => setTimeout(r, 50));
const SENTENCE = 'title: none | text: Semer les tomates en godets fin mars, repiquer en mai après les gelées.';

const findCompared = () => listModels().find(isComparedModel) ?? null;

export default function WriterBench() {
  const { lines, add, clear } = useLog();
  const [model, setModel] = useState<InstalledWriter | null>(() => installedWriter());
  const [compared, setCompared] = useState<StoredModel | null>(findCompared);
  const [busy, setBusy] = useState(false);

  // Fichier copié par la première version du banc : vérifié une fois, puis reconnu.
  useEffect(() => {
    if (!model) void adoptExistingWriter().then(setModel);
  }, [model]);

  const guard = (fn: () => Promise<void>) => async () => {
    setBusy(true);
    await pause();
    try {
      await fn();
    } catch (e) {
      add(`ÉCHEC ${errorText(e)}`);
    }
    setModel(installedWriter());
    setCompared(findCompared());
    setBusy(false);
  };

  const doImport = guard(async () => {
    add('Import : choisis le fichier du modèle de rédaction (.gguf)…');
    const res = await importWriterModel();
    if (res.kind === 'installed') add(`Import OK, fichier vérifié : ${mo(res.model.sizeBytes)}`);
    else add(res.kind === 'refused' ? `Import refusé : ${res.reason}` : 'Import annulé');
  });

  const doImportCompared = guard(async () => {
    add(`Import : choisis le fichier ${COMPARED_MODEL.label} (.gguf). La copie et la vérification prennent une à plusieurs minutes…`);
    const res = await importModel(isComparedModel);
    if (res.kind === 'canceled') return add('Import annulé');
    if (res.kind === 'refused') return add(t.writerBench.comparedRefused[res.reason]);
    add(`Import OK : ${res.model.name}, ${mo(res.model.sizeBytes)}`);
    add(`  version : ${knownComparedVersion(res.sha256) ?? 'inconnue de Sillon'} ; SHA-256 ${res.sha256}`);
    // Une version importée avant est remplacée : 3 Go chacune.
    for (const m of listModels()) if (isComparedModel(m) && m.name !== res.model.name) deleteModel(m);
  });

  /** Mêmes tâches pour un modèle, chargé puis libéré : jamais deux modèles à la fois. */
  async function measureOne(label: string, uri: string, sizeBytes: number) {
    add(`=== ${label}, ${mo(sizeBytes)}, ${WRITER_ENGINE.threads} cœurs`);
    let w: LoadedWriter | null = null;
    try {
      w = await loadWriter(uri);
      add(`  chargement : ${w.loadMs} ms ; ${w.description}`);
      const tasks = compareTasks();
      const speeds: number[] = [];
      let ok = 0;
      let total = 0;
      for (const task of tasks) {
        await pause();
        const g = await generate(w, task.messages);
        const c = task.check(g.text);
        if (c.ok) ok++;
        total += g.ms;
        speeds.push(g.tokensPerSecond);
        add(`— ${task.label} : ${c.ok ? 'OK' : 'NON'} (${c.detail}), ${(g.ms / 1000).toFixed(1)} s`);
        add(`  « ${g.text.replace(/\n/g, ' / ')} »`);
      }
      speeds.sort((a, b) => a - b);
      add(`Bilan ${label} : ${ok}/${tasks.length} acceptés ; ${speeds[Math.floor(speeds.length / 2)].toFixed(1)} jetons/s ; ${(total / tasks.length / 1000).toFixed(1)} s par tâche`);
    } catch (e) {
      add(`ÉCHEC ${label} : ${errorText(e)}`);
    } finally {
      await releaseWriter(w);
      add('  modèle libéré');
    }
  }

  const measure = guard(async () => {
    if (model) await measureOne(WRITER_MODEL.label, model.uri, model.sizeBytes);
    if (compared) await measureOne(COMPARED_MODEL.label, compared.uri, compared.sizeBytes);
  });

  const coexist = guard(async () => {
    if (!model) return;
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
      {model ? (
        <>
          <BenchButton label={t.writerBench.coexist} onPress={coexist} disabled={busy} />
          <BenchButton
            label={t.writerBench.remove}
            onPress={() => {
              deleteWriterModel();
              setModel(null);
              add('Modèle supprimé.');
            }}
            disabled={busy}
          />
        </>
      ) : (
        <P>{t.writerBench.none}</P>
      )}
      <BenchButton label={t.writerBench.importCompared} onPress={doImportCompared} disabled={busy} />
      {(model || compared) && (
        <BenchButton label={model && compared ? t.writerBench.runBoth : t.writerBench.runOne} onPress={measure} disabled={busy} />
      )}
      {compared && (
        <BenchButton
          label={t.writerBench.removeCompared(mo(compared.sizeBytes))}
          onPress={() => {
            deleteModel(compared);
            setCompared(findCompared());
            add(`${COMPARED_MODEL.label} supprimé.`);
          }}
          disabled={busy}
        />
      )}
      <BenchButton label={t.common.clearLog} onPress={clear} disabled={busy} />
      <LogView lines={lines} />
    </BenchScreen>
  );
}
