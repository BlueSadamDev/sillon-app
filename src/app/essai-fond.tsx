// Banc d'essai du lot 7a : synchronisation en tâche de fond et batterie (étude, section 7.2).
import { useCallback, useEffect, useState } from 'react';

import { errorText } from '@/backup/folder';
import { BenchButton, BenchScreen, LogView, P } from '@/components/Bench';
import { useLog } from '@/components/useLog';
import {
  backgroundExchange,
  clearJournal,
  isBackgroundSyncOn,
  readJournal,
  setBackgroundSync,
  summarize,
} from '@/sync/essai/backgroundBench';
import { t } from '@/texts/fr';

export default function BackgroundBench() {
  const { lines, add, clear } = useLog();
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    isBackgroundSyncOn().then(setOn);
  }, []);
  useEffect(refresh, [refresh]);

  const act = (fn: () => Promise<void>) => async () => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      add(`ÉCHEC ${errorText(e)}`);
    }
    setBusy(false);
    refresh();
  };

  const toggle = act(async () => {
    await setBackgroundSync(!on);
    add(on ? 'Tâche de fond arrêtée.' : 'Tâche de fond inscrite : Android la lancera quand il le décidera (au plus toutes les 15 min).');
  });

  const now = act(async () => {
    const e = await backgroundExchange('écran');
    add(`Échange : ${e.result}, ${e.ms} ms (aller-retour ${e.ping ?? '–'} ms, accusé ${e.ack ?? '–'} ms)`);
  });

  const show = act(async () => {
    const list = await readJournal();
    for (const line of summarize(list)) add(line);
    for (const e of list.slice(-10))
      add(`${new Date(e.at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'medium' })} : ${e.result}, ${e.ms} ms`);
  });

  const reset = act(async () => {
    clearJournal();
    add('Journal des réveils effacé.');
  });

  return (
    <BenchScreen>
      <P>{t.backgroundBench.intro}</P>
      <P>{on ? t.backgroundBench.stateOn : t.backgroundBench.stateOff}</P>
      <BenchButton label={on ? t.backgroundBench.stop : t.backgroundBench.start} onPress={toggle} disabled={busy} />
      <BenchButton label={t.backgroundBench.now} onPress={now} disabled={busy} />
      <BenchButton label={t.backgroundBench.show} onPress={show} disabled={busy} />
      <BenchButton label={t.backgroundBench.reset} onPress={reset} disabled={busy} />
      <BenchButton label={t.common.clearLog} onPress={clear} disabled={busy} />
      <LogView lines={lines} />
    </BenchScreen>
  );
}
