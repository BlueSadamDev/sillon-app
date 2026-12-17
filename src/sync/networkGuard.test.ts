/// <reference types="node" />
// Lot 7 : garde-fou réseau (étude, section 3 ; CLAUDE.md, « Confidentialité »).
// L'APK de production a la permission Internet, mais seul src/sync/ ouvre des connexions, et
// seulement vers le relais (adresse Tailscale en .ts.net). Un ajout ailleurs fait échouer ce test.
import * as fs from 'fs';
import * as path from 'path';

import { relayUrl } from './essai/clientRelais';

const SRC = path.join(__dirname, '..');
const ROOT = path.join(SRC, '..');
const rel = (f: string) => path.relative(ROOT, f);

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

/** Seuls fichiers qui ouvrent une connexion, et la seule fonction permise à chacun. */
const ALLOWED: Record<string, RegExp[]> = {
  [path.join('src', 'sync', 'essai', 'clientRelais.ts')]: [/\bWebSocket\b/],
};

describe('garde-fou réseau', () => {
  const files = appFiles();

  it('parcourt bien le code de l’app', () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it('aucune fonction réseau hors des fichiers autorisés de src/sync/', () => {
    const found: string[] = [];
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      const allowed = ALLOWED[rel(file)] ?? [];
      for (const re of NETWORK_CALLS) {
        if (re.test(text) && !allowed.some((a) => a.source === re.source)) found.push(`${rel(file)} : ${re}`);
      }
    }
    expect(found).toEqual([]);
    for (const f of Object.keys(ALLOWED)) expect(f.startsWith(path.join('src', 'sync') + path.sep)).toBe(true);
  });

  it('le client du relais n’est utilisé que par les bancs « Relais » et « Tâche de fond »', () => {
    const users = files.filter((f) => /from '[^']*clientRelais'/.test(fs.readFileSync(f, 'utf8'))).map(rel);
    expect(users.sort()).toEqual([path.join('src', 'app', 'essai-relais.tsx'), path.join('src', 'sync', 'essai', 'backgroundBench.ts')].sort());
  });

  it('n’accepte que l’adresse Tailscale du relais', () => {
    expect(relayUrl('relais.exemple.ts.net:8443')).toBe(['wss', '://', 'relais.exemple.ts.net', ':8443'].join(''));
    for (const bad of ['exemple.com', 'relais.ts.net.exemple.com', '192.168.1.10:8443', 'ts.net', 'relais.exemple.ts.net:99999'])
      expect(relayUrl(bad)).toBeNull();
  });

  it('la caméra ne sert qu’à l’écran d’appairage', () => {
    const users = files.filter((f) => /from 'expo-camera'/.test(fs.readFileSync(f, 'utf8'))).map(rel);
    expect(users).toEqual([path.join('src', 'app', 'essai-appairage.tsx')]);
  });

  it('le build de production compare l’APK à la liste exacte des permissions autorisées', () => {
    const wf = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'build-apk.yml'), 'utf8');
    expect(wf).toContain('.github/permissions-production.txt');
    expect(wf).toContain('aapt');
    expect(wf).toContain('comm -23');
    const allowed = fs
      .readFileSync(path.join(ROOT, '.github', 'permissions-production.txt'), 'utf8')
      .split('\n')
      .filter((l) => l && !l.startsWith('#'));
    expect(allowed).toContain('android.permission.INTERNET');
    expect(allowed).toContain('android.permission.CAMERA');
    // Le micro n'arrivera qu'au lot 6, avec l'accord de l'utilisateur.
    expect(allowed).not.toContain('android.permission.RECORD_AUDIO');
    const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
    expect(app.expo.android.blockedPermissions).toContain('android.permission.RECORD_AUDIO');
    expect(app.expo.android.allowBackup).toBe(false);
  });
});
