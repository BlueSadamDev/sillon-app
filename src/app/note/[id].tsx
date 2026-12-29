// Note (DESIGN.md, « Écrans du lot 1 », n° 6) : en-tête (retour, chemin, menu « … »), titre,
// tags et date de modification, corps en mode écriture ou lecture, barre d'outils Markdown.
// Enregistrement automatique ; bascule « Lire » / « Écrire » dans l'en-tête et « Enregistrer » dans la
// barre d'outils (lot 1.1).
import * as Clipboard from 'expo-clipboard';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputSelectionChangeEvent,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSemantic } from '@/ai/SemanticProvider';
import { BackIcon, MoreIcon } from '@/components/icons';
import { RelatedNotes } from '@/components/RelatedNotes';
import { Sheet, SheetItem } from '@/components/Sheet';
import { useToast } from '@/components/Toast';
import { notesChanged } from '@/db/events';
import { openNotes } from '@/db/expoDb';
import type { NoteWithCount } from '@/db/notesRepo';
import { applyAction, continueList, type Action, type Selection } from '@/editor/format';
import { toggleTaskAt } from '@/editor/markdownPrep';
import { MarkdownView } from '@/editor/MarkdownView';
import { SAVE_DELAY_MS } from '@/editor/settings';
import { Toolbar } from '@/editor/Toolbar';
import { useKeyboardVisible } from '@/editor/useKeyboardVisible';
import { noteMarkdown } from '@/notes/markdown';
import { extractTags } from '@/notes/tags';
import { buildTree, descendantIds, pathOf, type TreeNode } from '@/notes/tree';
import { modifiedWhen } from '@/texts/dates';
import { t } from '@/texts/fr';
import { colors, font, radius, space, TOUCH, type } from '@/theme';

type Draft = { title: string; body: string };

export default function NoteScreen() {
  const { id, mode: startMode } = useLocalSearchParams<{ id: string; mode?: string }>();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardVisible();
  const { noteSaved } = useSemantic();

  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState<Draft>({ title: '', body: '' });
  const [mode, setMode] = useState<'write' | 'read'>('read');
  const [pinned, setPinned] = useState(false);
  const [archived, setArchived] = useState(false);
  const [parentId, setParentId] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState(0);
  const [summary, setSummary] = useState<string | null>(null);
  const [all, setAll] = useState<NoteWithCount[]>([]);
  const [menu, setMenu] = useState<'none' | 'actions' | 'move'>('none');
  const [selection, setSelection] = useState<Selection>({ start: 0, end: 0 });
  const [forcedSelection, setForcedSelection] = useState<Selection | undefined>(undefined);
  const bodyRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  // Ce qui est enregistré dans la base, et la dernière version tapée (pour l'enregistrement final).
  const saved = useRef<Draft>({ title: '', body: '' });
  const latest = useRef<Draft>({ title: '', body: '' });
  const trashed = useRef(false);
  useEffect(() => {
    latest.current = draft;
  }, [draft]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const repo = await openNotes();
      const [note, notes] = await Promise.all([repo.get(id), repo.all()]);
      if (!alive || !note) return;
      const d = { title: note.title, body: note.body };
      saved.current = d;
      setDraft(d);
      setPinned(note.pinned);
      setArchived(note.archivedAt !== null);
      setParentId(note.parentId);
      setUpdatedAt(note.updatedAt);
      setSummary(note.summary);
      setAll(notes);
      setMode(startMode === 'write' || (d.title === '' && d.body === '') ? 'write' : 'read');
      setLoaded(true);
    })();
    return () => {
      alive = false;
    };
  }, [id, startMode]);

  // Au retour de l'écran « Résumé et tags proposés » : relit le résumé et les tags ajoutés par ce bouton.
  useFocusEffect(
    useCallback(() => {
      if (!loaded) return;
      (async () => {
        const note = await (await openNotes()).get(id);
        if (!note) return;
        setSummary(note.summary);
        if (note.body !== saved.current.body && latest.current.body === saved.current.body) {
          const d = { title: note.title, body: note.body };
          saved.current = d;
          latest.current = d;
          setDraft(d);
          setUpdatedAt(note.updatedAt);
        }
      })().catch(() => undefined);
    }, [id, loaded]),
  );

  const save = useCallback(async () => {
    const d = latest.current;
    if (trashed.current || (d.title === saved.current.title && d.body === saved.current.body)) return;
    saved.current = d;
    await (await openNotes()).update(id, d);
    setUpdatedAt(Date.now());
    noteSaved();
  }, [id, noteSaved]);

  // Enregistrement automatique, peu après la dernière frappe.
  useEffect(() => {
    if (!loaded) return;
    const timer = setTimeout(save, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draft, loaded, save]);

  // Enregistrement immédiat quand l'app passe en arrière-plan, et en quittant la note
  // (une note laissée vide est alors effacée).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s !== 'active' && save());
    return () => {
      sub.remove();
      (async () => {
        await save();
        if (!trashed.current) await (await openNotes()).removeIfEmpty(id);
        notesChanged();
      })();
    };
  }, [id, save]);

  const tags = useMemo(() => extractTags(draft.body), [draft.body]);
  const path = useMemo(
    () => pathOf(id, all.map((n) => (n.id === id ? { ...n, parentId } : n))).slice(0, -1),
    [all, id, parentId],
  );

  const onBodyChange = (next: string) => {
    const cont = continueList(draft.body, next);
    if (cont) {
      setDraft((d) => ({ ...d, body: cont.text }));
      setForcedSelection(cont.selection);
    } else {
      setDraft((d) => ({ ...d, body: next }));
    }
  };

  const onSelectionChange = (e: TextInputSelectionChangeEvent) => {
    setSelection(e.nativeEvent.selection);
    if (forcedSelection) setForcedSelection(undefined);
  };

  const onAction = (action: Action) => {
    const edit = applyAction(action, draft.body, selection);
    setDraft((d) => ({ ...d, body: edit.text }));
    setForcedSelection(edit.selection);
    setSelection(edit.selection);
    bodyRef.current?.focus();
  };

  const onNoteLink = useCallback(async (title: string) => {
    const repo = await openNotes();
    const target = (await repo.findByTitle(title)) ?? (await repo.create({ title }));
    router.push({ pathname: '/note/[id]', params: { id: target.id } });
  }, []);

  /** Mode lecture : toucher une case la coche ou la décoche, et enregistre tout de suite (lot 1.1). */
  const onToggleTask = useCallback(
    (line: number) => {
      const d = latest.current;
      const body = toggleTaskAt(d.body, line);
      if (body === d.body) return;
      latest.current = { ...d, body };
      setDraft(latest.current);
      save();
    },
    [save],
  );

  async function togglePin() {
    setMenu('none');
    await (await openNotes()).setPinned(id, !pinned);
    setPinned(!pinned);
    notesChanged();
  }

  /** Bouton « Enregistrer » : enregistre tout de suite et revient à l'écran précédent. */
  async function saveAndClose() {
    Keyboard.dismiss();
    await save();
    router.back();
  }

  function toggleMode() {
    save();
    setMode(mode === 'write' ? 'read' : 'write');
  }

  /** Menu « … » : copie la note entière en Markdown dans le presse-papiers (lot 1.1). */
  async function copyAll() {
    setMenu('none');
    await Clipboard.setStringAsync(noteMarkdown(latest.current));
    toast({ message: t.note.copied });
  }

  /** Menu « … » : résumé et tags proposés par l'IA locale (lot 4). La dernière version tapée est enregistrée d'abord. */
  async function proposals() {
    setMenu('none');
    await save();
    router.push({ pathname: '/proposer', params: { id } });
  }

  /** Menu « … » : partager la note (F10, lot 2.1). La dernière version tapée est enregistrée d'abord. */
  async function share() {
    setMenu('none');
    await save();
    router.push({ pathname: '/partager', params: { id } });
  }

  async function toggleArchive() {
    setMenu('none');
    await save();
    const repo = await openNotes();
    if (archived) {
      await repo.unarchive(id);
      setArchived(false);
      notesChanged();
      toast({ message: t.note.unarchived });
      return;
    }
    const count = await repo.archive(id);
    setArchived(true);
    notesChanged();
    toast({
      message: count > 1 ? t.note.archivedWithChildren(count - 1) : t.note.archived,
      action: {
        label: t.note.undo,
        run: async () => {
          await repo.unarchive(id);
          setArchived(false);
          notesChanged();
        },
      },
    });
  }

  async function newChild() {
    setMenu('none');
    await save();
    const child = await (await openNotes()).create({ parentId: id });
    router.push({ pathname: '/note/[id]', params: { id: child.id, mode: 'write' } });
  }

  async function moveTo(newParent: string | null) {
    setMenu('none');
    await save();
    if (await (await openNotes()).move(id, newParent)) {
      setParentId(newParent);
      notesChanged();
    }
  }

  async function trash() {
    setMenu('none');
    await save();
    const repo = await openNotes();
    const count = await repo.trash(id);
    trashed.current = true;
    notesChanged();
    router.back();
    toast({
      message: count > 1 ? t.note.trashedWithChildren(count - 1) : t.note.trashed,
      action: {
        label: t.note.undo,
        run: async () => {
          await repo.restore(id);
          notesChanged();
        },
      },
    });
  }

  const header = (
    <View style={styles.meta}>
      {mode === 'read' && <Text style={type.noteTitle}>{draft.title || t.note.untitled}</Text>}
      {mode === 'read' && summary !== null && (
        <Text style={[type.secondary, styles.summary]}>
          <Text style={styles.summaryLabel}>{t.note.summaryLabel}. </Text>
          {summary}
        </Text>
      )}
      {(tags.length > 0 || updatedAt > 0) && (
        <View style={styles.tags}>
          {tags.map((tag) => (
            <Text key={tag} style={styles.tag}>
              #{tag}
            </Text>
          ))}
          {updatedAt > 0 && <Text style={type.small}>{t.note.modified(modifiedWhen(updatedAt, new Date()))}</Text>}
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.fill} edges={['top']}>
      <View style={styles.headerBar}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.note.back} onPress={() => router.back()} style={styles.icon}>
          <BackIcon />
        </Pressable>
        <Text style={[type.small, styles.path]} numberOfLines={1}>
          {path.length > 0 ? [...path.map((n) => n.title || t.note.untitled), draft.title || t.note.untitled].join(' › ') : ''}
        </Text>
        {loaded && (
          <Pressable
            accessibilityRole="button"
            onPress={toggleMode}
            style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}>
            <Text style={styles.toggleText}>{mode === 'write' ? t.note.read : t.note.write}</Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="button" accessibilityLabel={t.note.menu} onPress={() => setMenu('actions')} style={styles.icon}>
          <MoreIcon />
        </Pressable>
      </View>

      {loaded && (
        <KeyboardAvoidingView style={styles.fill} behavior="padding">
          {mode === 'write' ? (
            <View style={styles.fill}>
              <View style={styles.writeHead}>
                <TextInput
                  value={draft.title}
                  onChangeText={(title) => setDraft((d) => ({ ...d, title: title.replace(/\n/g, ' ') }))}
                  placeholder={t.note.titlePlaceholder}
                  placeholderTextColor={colors.inkMuted}
                  accessibilityLabel={t.note.titlePlaceholder}
                  multiline
                  autoFocus={draft.title === '' && draft.body === ''}
                  submitBehavior="submit"
                  onSubmitEditing={() => bodyRef.current?.focus()}
                  style={[type.noteTitle, styles.titleInput]}
                />
                {header}
              </View>
              <TextInput
                ref={bodyRef}
                value={draft.body}
                onChangeText={onBodyChange}
                onSelectionChange={onSelectionChange}
                selection={forcedSelection}
                placeholder={t.note.bodyPlaceholder}
                placeholderTextColor={colors.inkMuted}
                accessibilityLabel={t.note.bodyPlaceholder}
                multiline
                autoFocus={draft.title !== '' && draft.body === ''}
                textAlignVertical="top"
                style={[type.bodyWrite, styles.bodyInput]}
              />
            </View>
          ) : (
            <View style={styles.fill}>
              <MarkdownView
                value={draft.body}
                onNoteLink={onNoteLink}
                onToggleTask={onToggleTask}
                header={header}
                footer={<RelatedNotes noteId={id} />}
              />
            </View>
          )}
          {mode === 'write' ? (
            <Toolbar onAction={onAction} onSave={saveAndClose} bottom={keyboard ? 0 : insets.bottom} />
          ) : (
            <View style={{ height: insets.bottom }} />
          )}
        </KeyboardAvoidingView>
      )}

      <Sheet visible={menu === 'actions'} onClose={() => setMenu('none')}>
        <SheetItem label={pinned ? t.note.unpin : t.note.pin} onPress={togglePin} />
        <SheetItem label={t.note.copyAll} onPress={copyAll} />
        <SheetItem label={t.note.proposals} onPress={proposals} />
        <SheetItem label={t.note.share} onPress={share} />
        <SheetItem label={t.note.newChild} onPress={newChild} />
        <SheetItem label={t.note.move} onPress={() => setMenu('move')} />
        <SheetItem label={archived ? t.note.unarchive : t.note.archive} onPress={toggleArchive} />
        <SheetItem label={t.note.trash} onPress={trash} />
      </Sheet>

      <Sheet visible={menu === 'move'} title={t.note.moveTitle} onClose={() => setMenu('none')}>
        <SheetItem label={t.note.moveRoot} onPress={() => moveTo(null)} />
        <MoveTargets nodes={buildTree(all)} exclude={[id, ...descendantIds(id, all)]} onPick={moveTo} depth={0} />
      </Sheet>
    </SafeAreaView>
  );
}

/** Notes où l'on peut ranger la note courante (ni elle-même ni ses sous-notes), en arbre. */
function MoveTargets({
  nodes,
  exclude,
  onPick,
  depth,
}: {
  nodes: TreeNode<NoteWithCount>[];
  exclude: string[];
  onPick: (id: string) => void;
  depth: number;
}) {
  return (
    <>
      {nodes
        .filter((n) => !exclude.includes(n.note.id))
        .map((n) => (
          <View key={n.note.id}>
            <SheetItem label={n.note.title || t.note.untitled} indent={depth} onPress={() => onPick(n.note.id)} />
            <MoveTargets nodes={n.children} exclude={exclude} onPick={onPick} depth={depth + 1} />
          </View>
        ))}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  headerBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 4 },
  icon: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  path: { flex: 1, textAlign: 'center' },
  // Bouton secondaire (DESIGN.md) : contour line, fond surface, texte ink.
  toggle: {
    minHeight: TOUCH,
    paddingHorizontal: 14,
    borderRadius: radius.chip,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleText: { ...font('bold'), fontSize: 14, color: colors.ink },
  pressed: { backgroundColor: colors.surfaceAlt },
  writeHead: { paddingHorizontal: space.screenNote, gap: 4 },
  titleInput: { padding: 0, paddingVertical: 4 },
  meta: { gap: 8, paddingBottom: 12 },
  summary: { fontStyle: 'italic' },
  summaryLabel: { ...font('bold'), fontStyle: 'normal' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  tag: {
    ...type.small,
    color: colors.inkSoft,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    overflow: 'hidden',
  },
  bodyInput: { flex: 1, paddingHorizontal: space.screenNote, paddingTop: 4, paddingBottom: 24 },
});
