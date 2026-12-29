// Compte (DESIGN.md, « Écrans du lot 1 », n° 9) : Sécurité, Sauvegarde (lot 2), Données.
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAccount } from '@/account/AccountProvider';
import { useSemantic } from '@/ai/SemanticProvider';
import { installedWriter } from '@/ai/writerModel';
import { useBackup } from '@/backup/BackupProvider';
import { LOCK_DELAYS_MIN } from '@/account/settings';
import { BackHeader } from '@/components/BackHeader';
import { SectionLabel } from '@/components/notes';
import { useToast } from '@/components/Toast';
import { PrimaryButton, ProblemText, SecondaryButton, TextLink } from '@/components/ui';
import { exportPlainZip } from '@/backup/exportDevice';
import { daysBetween } from '@/backup/status';
import { openNotes } from '@/db/expoDb';
import { shortDate } from '@/texts/dates';
import { t } from '@/texts/fr';
import { colors, font, radius, space, TOUCH, type } from '@/theme';

export default function AccountScreen() {
  const account = useAccount();
  const backup = useBackup();
  const semantic = useSemantic();
  const [writerReady, setWriterReady] = useState(false);
  useFocusEffect(useCallback(() => setWriterReady(installedWriter() !== null), []));
  const toast = useToast();
  const a = t.accountScreen;
  const [exporting, setExporting] = useState(false);

  const b = t.backup;

  async function changeFolder() {
    if (await backup.chooseFolder()) toast({ message: a.backupFolderChanged });
  }

  async function backupNow() {
    const result = await backup.backupNow();
    if (result.ok) toast({ message: b.done });
  }

  function lastBackupText(): string {
    const last = backup.status.lastSuccessAt;
    if (last === null) return b.never;
    const now = new Date();
    const days = daysBetween(last, now);
    if (days === 0) return b.lastToday(shortDate(last, now));
    return days === 1 ? b.lastYesterday : b.lastDays(days);
  }

  function confirmExport() {
    const e = t.exportPlain;
    Alert.alert(e.warningTitle, e.warningText, [
      { text: e.cancel, style: 'cancel' },
      { text: e.choose, onPress: () => void runExport() },
    ]);
  }

  async function runExport() {
    setExporting(true);
    const result = await exportPlainZip();
    setExporting(false);
    if (result.ok) toast({ message: t.exportPlain.done(result.folder) });
    else if (result.problem === 'failed') toast({ message: t.exportPlain.failed });
  }

  function confirmWipe() {
    Alert.alert(a.wipeTitle, a.wipeText, [
      { text: a.keep, style: 'cancel' },
      {
        text: a.wipeContinue,
        style: 'destructive',
        onPress: () =>
          Alert.alert(a.wipeTitle2, backup.folderName ? a.wipeText2Backup : a.wipeText2, [
            { text: a.keep, style: 'cancel' },
            { text: a.wipeConfirm, style: 'destructive', onPress: wipe },
          ]),
      },
    ]);
  }

  async function wipe() {
    await (await openNotes()).wipe();
    await backup.forget();
    await account.forget();
  }

  return (
    <SafeAreaView style={styles.fill} edges={['top', 'bottom']}>
      <BackHeader />
      <ScrollView contentContainerStyle={styles.screen}>
        <View style={styles.head}>
          <Text accessibilityRole="header" style={type.greeting}>
            {a.title}
          </Text>
          <Text style={type.secondary}>{a.signedIn(account.username)}</Text>
        </View>

        <View style={styles.group}>
          <SectionLabel>{a.security}</SectionLabel>
          <View style={styles.card}>
            <Pressable accessibilityRole="button" onPress={() => router.push('/mot-de-passe')} style={styles.row}>
              <Text style={type.rowTitle}>{a.changePassword}</Text>
            </Pressable>
            <View style={[styles.row, styles.separator]}>
              <Text style={[type.rowTitle, styles.grow]}>{a.biometrics}</Text>
              <Switch
                accessibilityLabel={a.biometrics}
                value={account.biometrics}
                disabled={!account.canUseBiometrics}
                onValueChange={(on) => void account.setBiometrics(on)}
                trackColor={{ true: colors.accent, false: colors.line }}
                thumbColor={colors.surface}
              />
            </View>
            {!account.canUseBiometrics && <Text style={[type.secondary, styles.note]}>{a.biometricsMissing}</Text>}
            <View style={[styles.block, styles.separator]}>
              <Text style={type.rowTitle}>{a.lockDelay}</Text>
              <View style={styles.chips}>
                {LOCK_DELAYS_MIN.map((min) => {
                  const selected = account.lockDelayMin === min;
                  return (
                    <Pressable
                      key={min}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      onPress={() => account.setLockDelay(min)}
                      style={[styles.chip, selected && styles.chipSelected]}>
                      <Text style={[styles.chipText, selected && font('bold')]}>{a.delay(min)}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={type.secondary}>{a.lockDelayHint}</Text>
            </View>
          </View>
        </View>

        <View style={styles.group}>
          <SectionLabel>{a.backup}</SectionLabel>
          {backup.configured ? (
            <View style={styles.card}>
              <View style={styles.block}>
                <Text style={type.rowTitle}>{a.backupFolder(backup.folderName ?? '')}</Text>
                {backup.problem ? (
                  <ProblemText>{b.problems[backup.problem]}</ProblemText>
                ) : (
                  <Text style={type.secondary}>{lastBackupText()}</Text>
                )}
                {backup.problem === 'folder-lost' ? (
                  <PrimaryButton label={b.chooseAgain} onPress={changeFolder} disabled={backup.running} />
                ) : (
                  <PrimaryButton
                    label={backup.running ? b.running : b.now}
                    onPress={backupNow}
                    disabled={backup.running}
                  />
                )}
                {backup.problem === 'folder-lost' ? (
                  <SecondaryButton label={b.now} onPress={backupNow} disabled={backup.running} />
                ) : (
                  <SecondaryButton label={a.backupOtherFolder} onPress={changeFolder} disabled={backup.running} />
                )}
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/sauvegarde', params: { mode: 'password' } })}
                style={[styles.row, styles.separator]}>
                <Text style={type.rowTitle}>{a.backupChangePassword}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/restaurer')}
                disabled={backup.running}
                style={[styles.row, styles.separator]}>
                <Text style={type.rowTitle}>{t.restore.title}</Text>
              </Pressable>
            </View>
          ) : (
            <View style={[styles.card, styles.block]}>
              <Text style={type.secondary}>{a.backupNone}</Text>
              <PrimaryButton label={a.backupSetup} onPress={() => router.push('/sauvegarde')} />
              <SecondaryButton label={t.restore.title} onPress={() => router.push('/restaurer')} />
            </View>
          )}
        </View>

        <View style={styles.group}>
          <SectionLabel>{t.semantic.title}</SectionLabel>
          <View style={styles.card}>
            <Pressable accessibilityRole="button" onPress={() => router.push('/modele')} style={styles.row}>
              <Text style={[type.rowTitle, styles.grow]}>
                {semantic.modelStatus === 'ready' ? t.semantic.accountReady : t.semantic.accountAbsent}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.group}>
          <SectionLabel>{t.writer.title}</SectionLabel>
          <View style={styles.card}>
            <Pressable accessibilityRole="button" onPress={() => router.push('/modele-redaction')} style={styles.row}>
              <Text style={[type.rowTitle, styles.grow]}>
                {writerReady ? t.semantic.accountReady : t.semantic.accountAbsent}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.group}>
          <SectionLabel>{a.data}</SectionLabel>
          <View style={[styles.card, styles.block]}>
            <Text style={type.secondary}>{t.exportPlain.hint}</Text>
            <SecondaryButton
              label={exporting ? t.exportPlain.running : t.exportPlain.button}
              onPress={confirmExport}
              disabled={exporting}
            />
          </View>
          <View style={[styles.card, styles.block]}>
            <Text style={type.secondary}>{a.wipeHint}</Text>
            <SecondaryButton label={a.wipe} onPress={confirmWipe} />
          </View>
        </View>

        <TextLink label={a.benches} onPress={() => router.push('/essais')} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  screen: { paddingHorizontal: space.screenHome, paddingBottom: space.block, gap: space.block },
  head: { gap: 4 },
  group: { gap: space.grid },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    paddingHorizontal: 14,
  },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: TOUCH + 8, gap: 12 },
  separator: { borderTopWidth: 1, borderTopColor: colors.lineList },
  grow: { flex: 1 },
  note: { paddingBottom: 12 },
  block: { paddingVertical: 14, gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: TOUCH,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
  },
  chipSelected: { backgroundColor: colors.surfaceAlt, borderColor: colors.inkMuted },
  chipText: { ...font('regular'), fontSize: 14, color: colors.ink },
});
