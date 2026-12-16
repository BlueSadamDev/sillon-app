// Compacte la base du relais : rend au disque la place des messages effacés (VACUUM).
// À lancer relais arrêté (la commande `sillon-relais compacter` l'arrête puis le relance).
import { statSync } from 'node:fs';

import { Store } from '../src/store.ts';

const path = process.env.RELAIS_DB ?? 'relais.db';
const size = () => {
  let total = 0;
  for (const f of [path, `${path}-wal`]) {
    try {
      total += statSync(f).size;
    } catch {
      // fichier absent
    }
  }
  return `${(total / 1024 / 1024).toFixed(1)} Mo`;
};

const before = size();
const store = new Store(path);
store.db.exec('PRAGMA wal_checkpoint(TRUNCATE); VACUUM; PRAGMA wal_checkpoint(TRUNCATE);');
store.close();
console.log(`Base compactée : ${before} → ${size()}`);
