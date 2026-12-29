// Le bilan de la semaine (lot 4), dans l'onglet Insights : ce que les notes récentes rappellent, ce qui
// est resté ouvert, et une note à redécouvrir. Chaque élément ouvre sa note.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { isEmptyReview, openText } from '@/ai/review';
import { useSemantic } from '@/ai/SemanticProvider';
import { SectionLabel } from '@/components/notes';
import { longDate } from '@/texts/dates';
import { t } from '@/texts/fr';
import { colors, font, radius, TOUCH, type } from '@/theme';

type Data = Awaited<ReturnType<ReturnType<typeof useSemantic>['review']>>;

export function WeeklyReview() {
  const s = t.review;
  const { review, version } = useSemantic();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [focused, setFocused] = useState(false);

  const load = useCallback(
    (redo: boolean) =>
      review(redo).then(
        (d) => {
          setData(d);
          setFailed(false);
        },
        () => setFailed(true),
      ),
    [review],
  );

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  // Relu à chaque retour sur l'onglet, et quand la lecture des notes avance.
  useEffect(() => {
    if (focused) void load(false);
  }, [focused, version, load]);

  if (failed) return <Text style={type.secondary}>{s.failed}</Text>;
  if (!data) return null;
  const { review: r, sense, titles } = data;
  const [year, month, day] = r.week.split('-').map(Number);
  const name = (id: string) => titles.get(id)?.trim() || t.note.untitled;

  return (
    <View style={styles.block}>
      <SectionLabel>{s.title(longDate(new Date(year, month - 1, day)))}</SectionLabel>

      {r.echoes.map((e) => (
        <View key={e.oldId} style={styles.card}>
          <Text style={type.rowTitle}>{s.echo}</Text>
          <Text style={type.secondary}>{s.echoText}</Text>
          <NoteLink id={e.recentId} title={name(e.recentId)} />
          <NoteLink id={e.oldId} title={name(e.oldId)} />
        </View>
      ))}

      {r.open.length > 0 && (
        <View style={styles.card}>
          <Text style={type.rowTitle}>{s.open}</Text>
          {r.open.map((o) => (
            <View key={`${o.noteId}-${o.line}`}>
              <Text style={type.bodyRead}>{openText(o.line)}</Text>
              <NoteLink id={o.noteId} title={name(o.noteId)} />
            </View>
          ))}
        </View>
      )}

      {r.rediscover !== null && (
        <View style={styles.card}>
          <Text style={type.rowTitle}>{s.rediscover}</Text>
          <Text style={type.secondary}>{s.rediscoverText}</Text>
          <NoteLink id={r.rediscover} title={name(r.rediscover)} />
        </View>
      )}

      {isEmptyReview(r) && <Text style={type.secondary}>{s.empty}</Text>}
      {sense !== 'ok' && <Text style={type.secondary}>{s.sense[sense]}</Text>}

      <Pressable accessibilityRole="button" onPress={() => void load(true)} style={styles.link}>
        <Text style={styles.linkText}>{s.redo}</Text>
      </Pressable>
    </View>
  );
}

function NoteLink({ id, title }: { id: string; title: string }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={t.ask.open(title)}
      onPress={() => router.push({ pathname: '/note/[id]', params: { id } })}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
      <Text style={styles.linkText} numberOfLines={1}>
        {title} →
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  block: { gap: 14 },
  card: { backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 8 },
  link: { minHeight: TOUCH, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  linkText: { ...font('bold'), fontSize: 14, color: colors.ink },
});
