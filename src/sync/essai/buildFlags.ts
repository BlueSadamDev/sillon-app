// Lot 7.0 : les bancs qui utilisent le réseau n'existent que dans l'app « Sillon (essai) ».
// Le workflow build-essai-apk.yml est le seul à mettre `extra.sillonEssaiReseau` à vrai.
// (De toute façon, l'APK de production n'a pas la permission Internet : rien ne pourrait sortir.)
import Constants from 'expo-constants';

export const NETWORK_BENCHES = Constants.expoConfig?.extra?.sillonEssaiReseau === true;
