// Onglet Insights (lot 4) : questions posées à ses notes. Sillon montre les passages qui en parlent,
// tels qu'ils sont écrits, avec un lien vers leur note ; la phrase qui répond le mieux est en gras.
import { router } from 'expo-router';
import { Fragment, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { displayLines } from '@/ai/ask';
import type { Found } from '@/ai/passages';
import { useSemantic } from '@/ai/SemanticProvider';
import { SectionLabel } from '@/components/notes';
import { t } from '@/texts/fr';
import { colors, font, radius, space, TOUCH, type } from '@/theme';

type Highlight = { noteId: string; index: number; line: string };
type State =
  | { kind: 'idle' }
  | { kind: 'working' }
  | { kind: 'failed' }
  | { kind: 'ready'; found: Found[]; highlight: Highlight | null };

export default function Insights() {
  const s = t.ask;
  const { ask, modelStatus, passageProgress } = useSemantic();
  const [question, setQuestion] = useState('');
  const [state, setState] = useState<State>({ kind: 'idle' });
  const request = useRef(0);
  const blocked = state.kind === 'working' || question.trim() === '';

  async function submit() {
    if (blocked) return;
    const id = ++request.current;
    Keyboard.dismiss();
    setState({ kind: 'working' });
    try {
      const { found, highlight } = await ask(question);
      if (id !== request.current) return;
      setState({ kind: 'ready', found, highlight: null });
      // Les passages sont déjà affichés ; la phrase en gras arrive juste après.
      const line = await highlight;
      if (line && id === request.current) setState({ kind: 'ready', found, highlight: line });
    } catch {
      if (id === request.current) setState({ kind: 'failed' });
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
          onSubmitEditing={() => void submit()}
          style={styles.input}
        />
        <Pressable
          accessibilityRole="button"
          disabled={blocked}
          onPress={() => void submit()}
          style={({ pressed }) => [styles.button, (pressed || blocked) && styles.dim]}>
          <Text style={styles.buttonText}>{s.ask}</Text>
        </Pressable>

        {modelStatus === 'absent' && (
          <View style={styles.card}>
            <Text style={type.secondary}>{s.absentSense}</Text>
            <Pressable accessibilityRole="link" onPress={() => router.push('/modele')} style={styles.link}>
              <Text style={styles.linkText}>{s.absentAction}</Text>
            </Pressable>
          </View>
        )}
        {modelStatus === 'ready' && passageProgress.done < passageProgress.total && (
          <Text style={type.secondary}>{s.reading(passageProgress.done, passageProgress.total)}</Text>
        )}

        {state.kind === 'working' && <Text style={type.secondary}>{s.working}</Text>}
        {state.kind === 'failed' && <Text style={type.secondary}>{s.failed}</Text>}
        {state.kind === 'ready' && state.found.length === 0 && (
          <View style={styles.card}>
            <Text style={type.rowTitle}>{s.unknown}</Text>
          </View>
        )}
        {state.kind === 'ready' && state.found.length > 0 && (
          <>
            <SectionLabel>{s.found(state.found.length)}</SectionLabel>
            {state.found.map((p) => (
              <PassageCard key={`${p.noteId}-${p.index}`} passage={p} highlight={state.highlight} />
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function PassageCard({ passage, highlight }: { passage: Found; highlight: Highlight | null }) {
  const title = passage.title.trim() || t.note.untitled;
  const mine = highlight && highlight.noteId === passage.noteId && highlight.index === passage.index;
  const lines = displayLines(passage.text, mine ? highlight.line : null);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityHint={t.ask.open(title)}
      onPress={() => router.push({ pathname: '/note/[id]', params: { id: passage.noteId } })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <Text style={type.bodyRead}>
        {lines.map((line, i) => (
          <Fragment key={i}>
            {i > 0 && '\n'}
            {line.map((part, j) => (
              <Text key={j} style={part.strong ? styles.strong : undefined}>
                {part.text}
              </Text>
            ))}
          </Fragment>
        ))}
      </Text>
      <Text style={styles.linkText} numberOfLines={1}>
        {[title, passage.heading].filter(Boolean).join(' › ')} →
      </Text>
    </Pressable>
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
  pressed: { backgroundColor: colors.surfaceAlt },
  strong: { ...font('bold') },
  link: { minHeight: TOUCH, justifyContent: 'center' },
  linkText: { ...font('bold'), fontSize: 14, color: colors.ink },
});
