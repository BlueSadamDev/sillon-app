// Banc d'essai du lot 4 : modèle de rédaction sur le S21, avec les vraies consignes et le vrai gardien,
// sur des notes FICTIVES. Mesure le chargement, la vitesse et la qualité, et vérifie que la recherche
// par le sens donne toujours les mêmes vecteurs après usage du modèle de rédaction.
import { useEffect, useState } from 'react';

import { embed, loadEmbedder, needsAppRestart, releaseEmbedder } from '@/ai/embedder';
import { installedModel } from '@/ai/embeddingModel';
import { EMBEDDING_MODEL, WRITER_ENGINE } from '@/ai/settings';
import { cosine } from '@/ai/similarity';
import { generate, loadWriter, releaseWriter, type LoadedWriter } from '@/ai/writer';
import { QUESTION_PROMPTS } from '@/ai/prompts';
import { benchTasks, evaluateQuestion, questionCases, questionMessagesFor } from '@/ai/writerBench';
import { adoptExistingWriter, deleteWriterModel, importWriterModel, installedWriter, type InstalledWriter } from '@/ai/writerModel';
import { errorText } from '@/backup/folder';
import { BenchButton, BenchScreen, LogView, P } from '@/components/Bench';
import { useLog } from '@/components/useLog';
import { t } from '@/texts/fr';

const mo = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(0)} Mo`;
const pause = () => new Promise((r) => setTimeout(r, 50));
const SENTENCE = 'title: none | text: Semer les tomates en godets fin mars, repiquer en mai après les gelées.';

export default function WriterBench() {
  const { lines, add, clear } = useLog();
  const [model, setModel] = useState<InstalledWriter | null>(() => installedWriter());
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
    setBusy(false);
  };

  const doImport = guard(async () => {
    add('Import : choisis le fichier du modèle de rédaction (.gguf)…');
    const res = await importWriterModel();
    if (res.kind === 'installed') add(`Import OK, fichier vérifié : ${mo(res.model.sizeBytes)}`);
    else add(res.kind === 'refused' ? `Import refusé : ${res.reason}` : 'Import annulé');
  });

  const measure = guard(async () => {
    if (!model) return;
    add(`Mesure : ${mo(model.sizeBytes)}, ${WRITER_ENGINE.threads} cœurs, contexte ${WRITER_ENGINE.contextTokens} jetons`);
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
      // Questions : trois formulations de la consigne, comparées sur les mêmes cas.
      const cases = questionCases();
      const withAnswer = cases.filter((c) => c.answerIndex !== null).length;
      for (const variant of QUESTION_PROMPTS) {
        let good = 0;
        let refusedOk = 0;
        const problems: string[] = [];
        for (const c of cases) {
          await pause();
          const g = await generate(w, questionMessagesFor(c, variant));
          speeds.push(g.tokensPerSecond);
          const v = evaluateQuestion(c, g.text);
          if (v.ok && c.answerIndex === null) refusedOk++;
          else if (v.ok) good++;
          else problems.push(`${c.question.text} → ${v.detail} : « ${g.text.replace(/\n/g, ' / ').slice(0, 90)} »`);
        }
        add(`Consigne ${variant} : ${good}/${withAnswer} bonnes réponses, ${refusedOk}/${cases.length - withAnswer} bons refus`);
        for (const p of problems) add(`  ${p}`);
      }
      const sorted = [...speeds].sort((a, b) => a - b);
      add(`Fin : rédaction médiane ${sorted[Math.floor(sorted.length / 2)].toFixed(1)} jetons/s (résumé et tags acceptés : ${ok}/2)`);
    } finally {
      await releaseWriter(w);
      add('  modèle libéré');
    }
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
          <BenchButton label={t.writerBench.run(mo(model.sizeBytes))} onPress={measure} disabled={busy} />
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
      <BenchButton label={t.common.clearLog} onPress={clear} disabled={busy} />
      <LogView lines={lines} />
    </BenchScreen>
  );
}
