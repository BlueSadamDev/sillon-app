// Modèle de rédaction (lot 4), ouvert depuis Compte : import du fichier, suppression.
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { ModelRefusal } from '@/ai/modelCheck';
import { WRITER_MODEL } from '@/ai/settings';
import { adoptExistingWriter, deleteWriterModel, importWriterModel, installedWriter } from '@/ai/writerModel';
import { releaseSharedWriter } from '@/ai/writerSingleton';
import { BackHeader } from '@/components/BackHeader';
import { useToast } from '@/components/Toast';
import { PrimaryButton, ProblemText, SecondaryButton } from '@/components/ui';
import { t } from '@/texts/fr';
import { colors, radius, space, type } from '@/theme';

const mo = (bytes: number) => `${Math.round(bytes / 1_000_000)} Mo`;

export default function WriterModelScreen() {
  const s = t.writer;
  const common = t.semantic;
  const toast = useToast();
  const [model, setModel] = useState(() => installedWriter());
  const [checking, setChecking] = useState(false);
  const [refusal, setRefusal] = useState<ModelRefusal | null>(null);

  // Un fichier déjà copié par le banc d'essai est vérifié une fois, puis reconnu.
  useFocusEffect(
    useCallback(() => {
      void adoptExistingWriter().then(setModel);
    }, []),
  );

  async function importModel() {
    setRefusal(null);
    setChecking(true);
    try {
      const result = await importWriterModel();
      if (result.kind === 'refused') setRefusal(result.reason);
      if (result.kind === 'installed') toast({ message: s.installedToast });
    } catch {
      setRefusal('unreadable');
    }
    setModel(installedWriter());
    setChecking(false);
  }

  function confirmRemove() {
    Alert.alert(common.removeTitle, s.removeText, [
      { text: common.keep, style: 'cancel' },
      {
        text: common.removeConfirm,
        style: 'destructive',
        onPress: () =>
          void releaseSharedWriter().then(() => {
            deleteWriterModel();
            setModel(null);
            toast({ message: common.removed });
          }),
      },
    ]);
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

        <View style={styles.card}>
          {model ? (
            <>
              <Text style={type.rowTitle}>{common.installed(mo(model.sizeBytes))}</Text>
              <Text style={type.secondary}>{s.usage}</Text>
            </>
          ) : (
            <>
              <Text style={type.secondary}>{checking ? s.checking : s.absent(WRITER_MODEL.fileName)}</Text>
              {refusal && !checking && (
                <ProblemText>{refusal === 'no-space' ? s.noSpace : common.refused[refusal]}</ProblemText>
              )}
              <PrimaryButton label={common.import} onPress={importModel} disabled={checking} />
            </>
          )}
        </View>

        {model && <SecondaryButton label={common.remove} onPress={confirmRemove} />}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  screen: { paddingHorizontal: space.screenHome, paddingBottom: space.block, gap: space.block },
  head: { gap: 4 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    padding: 14,
    gap: 10,
  },
});
