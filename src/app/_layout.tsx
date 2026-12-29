import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { AccountProvider, useAccount } from '@/account/AccountProvider';
import { CreateAccount } from '@/account/ui/CreateAccount';
import { OfferBiometrics } from '@/account/ui/OfferBiometrics';
import { Unlock } from '@/account/ui/Unlock';
import { SemanticProvider } from '@/ai/SemanticProvider';
import { BackupProvider } from '@/backup/BackupProvider';
import { OfferBackup } from '@/backup/ui/OfferBackup';
import { StartupScreen } from '@/components/StartupScreen';
import { ToastProvider } from '@/components/Toast';
import { clearSharedFiles } from '@/share/send';
import { t } from '@/texts/fr';
import { colors, FONT_FILES } from '@/theme';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(FONT_FILES);
  // Copies laissées par un partage précédent (F10) : effacées à l'ouverture de l'app.
  useEffect(clearSharedFiles, []);
  return (
    <AccountProvider>
      <BackupProvider>
        <StatusBar style="dark" />
        {/* Si la police ne se charge pas, l'app démarre quand même avec celle du téléphone. */}
        <ToastProvider>{fontsLoaded || fontError ? <Gate /> : <StartupScreen />}</ToastProvider>
      </BackupProvider>
    </AccountProvider>
  );
}

/** Choisit quoi montrer selon le compte : création, empreinte, déverrouillage ou l'app. */
function Gate() {
  const { status, offerBiometrics, offerBackup, finishBackupOffer } = useAccount();
  // L'app n'est construite qu'après le premier déverrouillage ; ensuite, le verrou se pose par-dessus.
  const [opened, setOpened] = useState(false);
  if (status === 'unlocked' && !opened) setOpened(true);
  // Après « Effacer toutes les données », l'app repart de zéro (navigation comprise).
  if (status === 'none' && opened) setOpened(false);

  if (status === 'loading') return <StartupScreen />;
  if (status === 'none') return <CreateAccount />;
  if (status === 'unlocked' && offerBiometrics) return <OfferBiometrics />;
  if (status === 'unlocked' && offerBackup) return <OfferBackup onFinish={finishBackupOffer} />;
  return (
    <>
      {opened && (
        <SemanticProvider>
        <Stack screenOptions={{ contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="note/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="compte" options={{ headerShown: false }} />
          <Stack.Screen name="corbeille" options={{ headerShown: false }} />
          <Stack.Screen name="archives" options={{ headerShown: false }} />
          <Stack.Screen name="mot-de-passe" options={{ headerShown: false }} />
          <Stack.Screen name="sauvegarde" options={{ headerShown: false }} />
          <Stack.Screen name="restaurer" options={{ headerShown: false }} />
          <Stack.Screen name="partager" options={{ headerShown: false }} />
          <Stack.Screen name="essais" options={{ title: t.benches.title }} />
          <Stack.Screen name="essai-pcloud" options={{ title: t.pcloud.title }} />
          <Stack.Screen name="essai-chiffrement" options={{ title: t.crypto.title }} />
          <Stack.Screen name="essai-markdown" options={{ title: t.markdown.title }} />
          <Stack.Screen name="essai-embeddings" options={{ title: t.embeddings.title }} />
          <Stack.Screen name="essai-redaction" options={{ title: t.writerBench.title }} />
          <Stack.Screen name="essai-dictee" options={{ title: t.dictationBench.title }} />
          <Stack.Screen name="essai-yjs" options={{ title: t.yjsBench.title }} />
          <Stack.Screen name="essai-libsodium" options={{ title: t.sodiumBench.title }} />
          <Stack.Screen name="essai-relais" options={{ title: t.relayBench.title }} />
          <Stack.Screen name="essai-appairage" options={{ title: t.pairingBench.title }} />
          <Stack.Screen name="modele" options={{ headerShown: false }} />
          <Stack.Screen name="modele-redaction" options={{ headerShown: false }} />
          <Stack.Screen name="proposer" options={{ headerShown: false }} />
        </Stack>
        </SemanticProvider>
      )}
      {status === 'locked' && <Unlock />}
    </>
  );
}
