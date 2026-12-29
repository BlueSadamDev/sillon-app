// La carte « Le sillon de la semaine » de l'accueil (lot 4) : une phrase tirée du bilan, et un lien
// vers l'onglet Insights. Sans bilan, le texte d'attente.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { headline } from '@/ai/review';
import { useSemantic } from '@/ai/SemanticProvider';
import { InsightCard } from '@/components/notes';
import { t } from '@/texts/fr';

export function HomeInsight() {
  const { review, version } = useSemantic();
  const [text, setText] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  useEffect(() => {
    if (!focused) return;
    let alive = true;
    review().then(
      ({ review: r, titles }) => {
        if (!alive) return;
        const s = t.home.insight;
        const name = (id: string) => titles.get(id)?.trim() || t.note.untitled;
        const h = headline(r);
        setText(
          h === null
            ? null
            : h.kind === 'echo'
              ? s.echo(name(h.recentId), name(h.oldId))
              : h.kind === 'open'
                ? s.open(h.count)
                : s.rediscover(name(h.noteId)),
        );
      },
      () => alive && setText(null),
    );
    return () => {
      alive = false;
    };
  }, [focused, version, review]);

  if (text === null) return <InsightCard text={t.home.insightWaiting} />;
  return <InsightCard text={text} onPress={() => router.navigate('/insights')} />;
}
