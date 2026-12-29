import { router } from 'expo-router';

import { BenchButton, BenchScreen, P } from '@/components/Bench';
import { NETWORK_BENCHES } from '@/sync/essai/buildFlags';
import { t } from '@/texts/fr';

export default function Benches() {
  return (
    <BenchScreen>
      <P>{t.benches.intro}</P>
      <BenchButton label={t.benches.pcloud} onPress={() => router.push('/essai-pcloud')} />
      <BenchButton label={t.benches.crypto} onPress={() => router.push('/essai-chiffrement')} />
      <BenchButton label={t.benches.markdown} onPress={() => router.push('/essai-markdown')} />
      <BenchButton label={t.benches.embeddings} onPress={() => router.push('/essai-embeddings')} />
      <BenchButton label={t.benches.writer} onPress={() => router.push('/essai-redaction')} />
      <BenchButton label={t.benches.dictation} onPress={() => router.push('/essai-dictee')} />
      <BenchButton label={t.benches.yjs} onPress={() => router.push('/essai-yjs')} />
      <BenchButton label={t.benches.sodium} onPress={() => router.push('/essai-libsodium')} />
      {NETWORK_BENCHES && <BenchButton label={t.benches.relay} onPress={() => router.push('/essai-relais')} />}
      {NETWORK_BENCHES && <BenchButton label={t.benches.pairing} onPress={() => router.push('/essai-appairage')} />}
    </BenchScreen>
  );
}
