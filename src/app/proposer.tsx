// Résumé et tags proposés pour une note (lot 4, étape 3), ouvert depuis le menu « … » d'une note.
// Le modèle ne rédige que lorsque cet écran est ouvert ; rien n'est changé sans l'accord de l'utilisateur :
// le résumé accepté va dans un champ à part, les tags acceptés sont ajoutés à la fin du texte (#mot).
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSemantic } from '@/ai/SemanticProvider';
import { proposeTags, summarizeNote } from '@/ai/insights';
import { releaseSharedWriter, sharedWriter } from '@/ai/writerSingleton';
import { BackHeader } from '@/components/BackHeader';
import { SproutIcon } from '@/components/icons';
import { SectionLabel } from '@/components/notes';
import { useToast } from '@/components/Toast';
import { notesChanged } from '@/db/events';
import { openNotes } from '@/db/expoDb';
import { extractTags } from '@/notes/tags';
import { t } from '@/texts/fr';
import { colors, font, radius, space, TOUCH, type } from '@/theme';

type Proposal = {
  summary: string | null;
  tags: string[];
};

type State =
  | { kind: 'loading' }
  | { kind: 'absent' }
  | { kind: 'empty' }
  | { kind: 'ready'; proposal: Proposal };

export default function ProposalsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = t.proposals;
  const toast = useToast();
  const { noteSaved } = useSemantic();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [kept, setKept] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [run, setRun] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      setState({ kind: 'loading' });
      const repo = await openNotes();
      const note = await repo.get(id);
      if (!alive || !note) return;
      setKept(note.summary);
      if (note.title.trim() === '' && note.body.trim() === '') return setState({ kind: 'empty' });
      const writer = sharedWriter();
      if (!writer) return setState({ kind: 'absent' });
      const excerpt = { title: note.title, body: note.body };
      const summary = await summarizeNote(writer, excerpt);
      const tags = await proposeTags(writer, excerpt, extractTags(note.body));
      if (!alive) return;
      const proposal = { summary: summary.ok ? summary.value : null, tags: tags.ok ? tags.value : [] };
      setChosen(proposal.tags);
      setState({ kind: 'ready', proposal });
    })().catch(() => alive && setState({ kind: 'ready', proposal: { summary: null, tags: [] } }));
    return () => {
      alive = false;
    };
  }, [id, run]);

  // Le modèle est libéré en quittant l'écran.
  useEffect(() => () => void releaseSharedWriter(), []);

  const keepSummary = useCallback(async (text: string | null) => {
    await (await openNotes()).setSummary(id, text);
    setKept(text);
    notesChanged();
    toast({ message: text === null ? s.summaryRemoved : s.summaryKept });
  }, [id, s, toast]);

  async function addTags() {
    const repo = await openNotes();
    const note = await repo.get(id);
    if (!note || chosen.length === 0) return;
    const body = `${note.body.trimEnd()}\n\n${chosen.map((tag) => `#${tag}`).join(' ')}`;
    await repo.update(id, { title: note.title, body });
    noteSaved();
    notesChanged();
    toast({ message: s.tagsAdded });
    router.back();
  }

  function toggle(tag: string) {
    setChosen((c) => (c.includes(tag) ? c.filter((x) => x !== tag) : [...c, tag]));
  }

  return (
    <SafeAreaView style={styles.fill} edges={['top', 'bottom']}>
      <BackHeader />
      <ScrollView contentContainerStyle={styles.screen}>
        <View style={styles.head}>
          <Text accessibilityRole="header" style={type.greeting}>
            {s.title}
          </Text>
          <Text style={type.secondary}>{s.intro}</Text>
        </View>

        {kept !== null && (
          <View style={styles.card}>
            <SectionLabel>{s.currentSummary}</SectionLabel>
            <Text style={type.bodyRead}>{kept}</Text>
            <Action label={s.removeSummary} onPress={() => void keepSummary(null)} />
          </View>
        )}

        {state.kind === 'loading' && <Text style={type.secondary}>{s.working}</Text>}
        {state.kind === 'empty' && <Text style={type.secondary}>{s.empty}</Text>}
        {state.kind === 'absent' && (
          <View style={styles.card}>
            <Text style={type.secondary}>{s.absent}</Text>
            <Action label={s.absentAction} onPress={() => router.push('/modele-redaction')} />
          </View>
        )}

        {state.kind === 'ready' && (
          <>
            <View style={styles.card}>
              <View style={styles.label}>
                <SproutIcon size={18} color={colors.inkMuted} />
                <SectionLabel>{s.summaryTitle}</SectionLabel>
              </View>
              {state.proposal.summary ? (
                <>
                  <Text style={type.bodyRead}>{state.proposal.summary}</Text>
                  <Action label={s.keepSummary} onPress={() => void keepSummary(state.proposal.summary)} primary />
                </>
              ) : (
                <Text style={type.secondary}>{s.summaryFailed}</Text>
              )}
            </View>

            <View style={styles.card}>
              <SectionLabel>{s.tagsTitle}</SectionLabel>
              {state.proposal.tags.length === 0 ? (
                <Text style={type.secondary}>{s.tagsNone}</Text>
              ) : (
                <>
                  <Text style={type.secondary}>{s.tagsHint}</Text>
                  <View style={styles.chips}>
                    {state.proposal.tags.map((tag) => {
                      const on = chosen.includes(tag);
                      return (
                        <Pressable
                          key={tag}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: on }}
                          onPress={() => toggle(tag)}
                          style={[styles.chip, on && styles.chipOn]}>
                          <Text style={[styles.chipText, on && styles.chipTextOn]}>#{tag}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Action label={s.addTags(chosen.length)} onPress={() => void addTags()} primary disabled={chosen.length === 0} />
                </>
              )}
            </View>

            <Action label={s.again} onPress={() => setRun((n) => n + 1)} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Action({ label, onPress, primary, disabled }: { label: string; onPress: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, primary ? styles.primary : styles.secondary, (pressed || disabled) && styles.dim]}>
      <Text style={[styles.buttonText, primary && styles.primaryText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  screen: { paddingHorizontal: space.screenHome, paddingBottom: 32, gap: 16 },
  head: { gap: 8 },
  card: { backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 12 },
  label: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { ...font('regular'), fontSize: 14, color: colors.ink },
  chipTextOn: { color: colors.onAccent },
  button: { minHeight: TOUCH, borderRadius: radius.chip, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderWidth: 1 },
  primary: { backgroundColor: colors.accent, borderColor: colors.accent },
  secondary: { backgroundColor: colors.surface, borderColor: colors.line },
  buttonText: { ...font('bold'), fontSize: 15, color: colors.ink },
  primaryText: { color: colors.onAccent },
  dim: { opacity: 0.6 },
});
