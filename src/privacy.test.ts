/// <reference types="node" />
// Test exécuté par Jest sur l'ordinateur (repris d'Aube). Garde-fou de confidentialité :
// aucun appel réseau, aucun console.log, aucune bibliothèque d'analytics, de suivi des plantages
// ou de publicité. Un ajout futur ferait échouer ce test.

import * as fs from 'fs';
import * as path from 'path';

const SRC = __dirname;
const ROOT = path.join(SRC, '..');

function appFiles(dir: string = SRC): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return appFiles(full);
    return /\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

const NETWORK_CALLS = [
  /\bfetch\s*\(/,
  /\bXMLHttpRequest\b/,
  /\bWebSocket\b/,
  /\bEventSource\b/,
  /\bsendBeacon\b/,
  /\bdownloadAsync\b/,
  /\bdownloadFileAsync\b/,
  /\bcreateDownloadTask\b/,
  /\buploadAsync\b/,
  /\.upload\s*\(/,
  /\bcreateUploadTask\b/,
  /\bopenBrowserAsync\b/,
  /\bopenURL\s*\(/,
];

// Lot 7.0 : une seule exception, le client du relais d'essai (WebSocket uniquement). Il ne sert que
// dans l'app « Sillon (essai) » : l'APK de production n'a pas la permission Internet.
const NETWORK_EXCEPTIONS: Record<string, RegExp[]> = {
  [path.join('src', 'sync', 'essai', 'clientRelais.ts')]: [/\bWebSocket\b/],
};

const FORBIDDEN_PACKAGES =
  /^(axios|@sentry\/|sentry-|@react-native-firebase\/|firebase|@amplitude\/|amplitude|@segment\/|mixpanel|@bugsnag\/|bugsnag|@datadog\/|posthog|expo-insights|expo-updates|react-native-blob-util|google-mobile-ads|react-native-google-mobile-ads)/;

describe('confidentialité', () => {
  const files = appFiles();

  it('parcourt bien le code de l’app', () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it('n’utilise aucune fonction réseau', () => {
    const found: string[] = [];
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      const allowed = NETWORK_EXCEPTIONS[path.relative(ROOT, file)] ?? [];
      for (const re of NETWORK_CALLS) {
        if (re.test(text) && !allowed.some((a) => a.source === re.source)) found.push(`${path.relative(ROOT, file)} : ${re}`);
      }
    }
    expect(found).toEqual([]);
  });

  it('le client réseau d’essai n’est utilisé que par l’écran du banc « Relais »', () => {
    const users = files.filter((f) => /from '[^']*clientRelais'/.test(fs.readFileSync(f, 'utf8')));
    expect(users.map((f) => path.relative(ROOT, f))).toEqual([path.join('src', 'app', 'essai-relais.tsx')]);
  });

  it('la caméra n’est utilisée que par l’écran du banc « Appairage » (masqué hors Sillon (essai))', () => {
    const users = files.filter((f) => /from 'expo-camera'/.test(fs.readFileSync(f, 'utf8')));
    expect(users.map((f) => path.relative(ROOT, f))).toEqual([path.join('src', 'app', 'essai-appairage.tsx')]);
  });

  it('ne contient aucune adresse Internet hors des notes fictives', () => {
    const found: string[] = [];
    for (const file of files.filter((f) => !f.includes(`${path.sep}__fixtures__${path.sep}`))) {
      fs.readFileSync(file, 'utf8')
        .split(/\r?\n/)
        .forEach((line, i) => {
          if (/(https?|wss?|ftp):\/\//i.test(line)) found.push(`${path.relative(ROOT, file)}:${i + 1}`);
        });
    }
    expect(found).toEqual([]);
  });

  it('n’écrit rien dans les journaux (console.*)', () => {
    const found = files.filter((f) => /\bconsole\.(log|info|warn|error|debug)\s*\(/.test(fs.readFileSync(f, 'utf8')));
    expect(found.map((f) => path.relative(ROOT, f))).toEqual([]);
  });

  it('n’installe aucune bibliothèque réseau, d’analytics, de suivi des plantages ou de publicité', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    expect(names.filter((n) => FORBIDDEN_PACKAGES.test(n))).toEqual([]);
  });

  it('le build de production retire la permission Internet', () => {
    const wf = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'build-apk.yml'), 'utf8');
    expect(wf).toContain('android.permission.INTERNET');
    expect(wf).toContain('aapt');
  });

  it('seule l’app « Sillon (essai) » active les bancs réseau, sous son propre identifiant (lot 7.0)', () => {
    const wf = (name: string) => fs.readFileSync(path.join(ROOT, '.github', 'workflows', name), 'utf8');
    const essai = wf('build-essai-apk.yml');
    expect(essai).toContain('com.bluesadamdev.sillon.essai');
    expect(essai).toContain('sillonEssaiReseau = true');
    for (const other of ['build-apk.yml', 'build-dev-apk.yml']) {
      expect(wf(other)).not.toContain('sillonEssaiReseau');
      // La caméra (QR code d'appairage) est retirée de tous les APK sauf « Sillon (essai) ».
      expect(wf(other)).toContain('android.permission.CAMERA');
    }
    expect(essai).not.toContain('android.permission.CAMERA');
    expect(wf('build-apk.yml')).toContain('contient la permission caméra');
    const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
    expect(app.expo.extra?.sillonEssaiReseau).toBeUndefined();
  });
});
