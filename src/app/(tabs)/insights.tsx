// Onglet Insights (lot 4) : questions posées à ses notes. L'app choisit les notes proches par le sens,
// le modèle de rédaction recopie la phrase qui répond (chargé à la demande, puis libéré), et l'app
// vérifie que la phrase figure bien dans la note. Sans note proche : « Je ne sais pas », sans modèle.
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSemantic } from '@/ai/SemanticProvider';
import { askNotes, type Asked } from '@/ai/ask';
import { INSIGHTS } from '@/ai/settings';
import { releaseSharedWriter, sharedWriter } from '@/ai/writerSingleton';
import { openNotes } from '@/db/expoDb';
import { t } from '@/texts/fr';
import { colors, font, radius, space, TOUCH, type } from '@/theme';

type Answer = { noteId: string; title: string; quote: string };
type State =
  | { kind: 'idle' }
  | { kind: 'working' }
  | { kind: 'absent'; what: 'writer' | 'sense' }
  | { kind: 'failed' }
  | { kind: 'unknown'; why: 'no-notes' | 'no-answer' }
  | { kind: 'found'; answers: Answer[] };

export default function Insights() {
  const s = t.ask;
  const { search } = useSemantic();
  const [question, setQuestion] = useState('');
  const [state, setState] = useState<State>({ kind: 'idle' });

  useEffect(() => () => void releaseSharedWriter(), []);

  async function ask() {
    const q = question.trim();
    if (q === '' || state.kind === 'working') return;
    setState({ kind: 'working' });
    try {
      const writer = sharedWriter();
      if (!writer) return setState({ kind: 'absent', what: 'writer' });
      const near = await search(q, [], INSIGHTS.questionThreshold);
      if (near.kind === 'absent') return setState({ kind: 'absent', what: 'sense' });
      if (near.kind === 'pending') return setState({ kind: 'unknown', why: 'no-notes' });
      const repo = await openNotes();
      const notes = (await Promise.all(near.notes.slice(0, INSIGHTS.maxExcerpts).map((r) => repo.get(r.id)))).filter(
        (n): n is NonNullable<typeof n> => n !== null && n.deletedAt === null,
      );
      const result: Asked = await askNotes(writer, q, notes);
      if (result.kind === 'unknown') return setState({ kind: 'unknown', why: notes.length === 0 ? 'no-notes' : 'no-answer' });
      const answers = result.quotes.map((r) => ({
        noteId: r.noteId,
        title: notes.find((n) => n.id === r.noteId)?.title || t.note.untitled,
        quote: r.quote,
      }));
      setState({ kind: 'found', answers });
    } catch {
      setState({ kind: 'failed' });
    }
  }

  return (
    <SafeAreaView style={styles.fill} edges={['top']}>
      <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
        <Text accessibilityRole="header" style={type.greeting}>
          {s.title}
        </Text>
        <Text style={type.secondary}>{s.intro}</Text>

        <TextInput
          value={question}
          onChangeText={setQuestion}
          placeholder={s.placeholder}
          placeholderTextColor={colors.inkMuted}
          accessibilityLabel={s.title}
          returnKeyType="search"
          onSubmitEditing={() => void ask()}
          style={styles.input}
        />
        <Pressable
          accessibilityRole="button"
          disabled={state.kind === 'working' || question.trim() === ''}
          onPress={() => void ask()}
          style={({ pressed }) => [styles.button, (pressed || state.kind === 'working' || question.trim() === '') && styles.dim]}>
          <Text style={styles.buttonText}>{s.ask}</Text>
        </Pressable>

        {state.kind === 'working' && <Text style={type.secondary}>{s.working}</Text>}
        {state.kind === 'failed' && <Text style={type.secondary}>{s.failed}</Text>}
        {state.kind === 'unknown' && (
          <View style={styles.card}>
            <Text style={type.rowTitle}>{state.why === 'no-notes' ? s.unknownNoNotes : s.unknownNoAnswer}</Text>
          </View>
        )}
        {state.kind === 'absent' && (
          <View style={styles.card}>
            <Text style={type.secondary}>{state.what === 'writer' ? s.absentWriter : s.absentSense}</Text>
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push(state.what === 'writer' ? '/essais' : '/modele')}
              style={styles.link}>
              <Text style={styles.linkText}>{s.absentAction}</Text>
            </Pressable>
          </View>
        )}
        {state.kind === 'found' &&
          state.answers.map((a) => (
            <View key={a.noteId} style={styles.card}>
              <Text style={type.bodyRead}>{a.quote}</Text>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={s.open(a.title)}
                onPress={() => router.push({ pathname: '/note/[id]', params: { id: a.noteId } })}
                style={styles.link}>
                <Text style={styles.linkText} numberOfLines={1}>
                  {s.foundIn(a.title)} →
                </Text>
              </Pressable>
            </View>
          ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  screen: { padding: space.screenHome, gap: 14 },
  input: {
    minHeight: TOUCH,
    borderRadius: radius.chip,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    ...font('regular'),
    fontSize: 16,
    color: colors.ink,
  },
  button: { minHeight: TOUCH, borderRadius: radius.chip, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  buttonText: { ...font('bold'), fontSize: 15, color: colors.onAccent },
  dim: { opacity: 0.6 },
  card: { backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 10 },
  link: { minHeight: 40, justifyContent: 'center' },
  linkText: { ...font('bold'), fontSize: 14, color: colors.ink },
});
