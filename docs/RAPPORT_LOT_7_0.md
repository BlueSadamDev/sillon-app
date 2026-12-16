# Rapport du lot 7.0 – Faisabilité de la synchronisation

État au 16 décembre 2026 : **lot 7.0 en cours.** Relais installé et mesuré sur le mini PC ; bancs Yjs et
libsodium construits (APK de production, run GitHub 45767200996), à mesurer sur le S21 ; banc Relais
prêt (app « Sillon (essai) »), build en attente ; appairage par QR code et tâche de fond à faire.

Ce rapport ne contient que des mesures et des noms de bibliothèques : ni note, ni adresse, ni nom de
machine. Les essais utilisent des textes fictifs (`src/**/__fixtures__/`) ou des octets aléatoires.
Référence : `docs/ETUDE_SYNCHRONISATION.md` (sections 4 à 7, 12 et 14).

## Versions utilisées

| Élément | Version |
| --- | --- |
| App | Expo SDK 58, React Native 0.88.1, moteur Hermes |
| Fusion des textes | `yjs` 13.6.33 (et `lib0` 0.2.120) |
| Chiffrement et signatures | `react-native-libsodium` 1.7.0 (déjà dans l'app) |
| Relais | Node.js 24.24 (NodeSource), `ws` 8.23.0, SQLite intégré à Node.js (`node:sqlite`) |
| Mini PC | Minisforum Z83-F (Atom x5-Z8350, 4 Go), Debian 13, AdGuard Home, Tailscale |

## Comment tester le réseau sans toucher l'APK de production

- **APK de production : inchangé**, toujours sans permission Internet (vérifié par son workflow).
- **App « Sillon (essai) »** (`build-essai-apk.yml`) : identifiant `com.bluesadamdev.sillon.essai`,
  installée à côté de Sillon avec sa propre base vide, permission Internet, mode release signé avec la
  clé d'essai standard (aucun secret). Seule app où les bancs réseau apparaissent (`extra.sillonEssaiReseau`).
- **Un seul fichier ouvre une connexion** : `src/sync/essai/clientRelais.ts`, qui n'accepte que les
  adresses en `.ts.net`. Le test de confidentialité (`src/privacy.test.ts`) le vérifie.
- Tout ce qui part est **chiffré sur l'appareil** (XChaCha20-Poly1305, clé tirée au sort qui ne quitte
  pas l'appareil) et **signé** (Ed25519). Le relais vérifie la signature et range des octets illisibles.

## 1. Relais sur le mini PC

### Installation (5 décembre 2026)

| Point | Résultat |
| --- | --- |
| Code | `server/` du dépôt, copié dans `/opt/sillon-relais`, non modifié ; tests 7/7 sur le mini PC |
| Service | `systemd`, compte système dédié, relancé automatiquement ; `MemoryMax=256M`, système de fichiers en lecture seule hors de sa base |
| Écoute | `127.0.0.1:8787` seulement ; **Tailscale Serve** l'expose en HTTPS (certificat `*.ts.net` automatique) sur le port 8443, au seul réseau Tailscale |
| Joignable depuis le téléphone (Tailscale) | **oui** (« 426 Upgrade Required » attendu pour une simple page) |
| AdGuard Home | **inchangé** : ports 53, 67 et 80 gardés, publicités toujours bloquées |
| Pare-feu | non modifié |
| Redémarrage du service | **oui**, revenu seul |
| Redémarrage complet du mini PC (deux fois) | **oui** : relais, Tailscale Serve et AdGuard revenus seuls |

### Mémoire et délais (test de charge sur le mini PC, faux appareils locaux)

| Essai | Volume | Durée | Délai envoi → accusé | Mémoire du service |
| --- | --- | --- | --- | --- |
| Au repos | – | – | – | ≈ 30 Mo |
| Charge 1 | 5 appareils × 2 000 messages de 1 Kio | 91 s (≈ 110 messages/s) | médiane 39 ms, 95 % < 89 ms, pire 138 ms | 50 Mo |
| Charge 2 | 10 appareils × 5 000 messages de 4 Kio | 531 s (≈ 94 messages/s) | médiane 103 ms, 95 % < 150 ms, pire 335 ms | plafond de 256 Mo atteint, sans arrêt ni redémarrage |

Pour comparaison, le même relais sur un ordinateur récent : médiane 1,5 ms.

Constats :
- **Largement suffisant pour l'usage prévu** : un téléphone et une tablette envoient au plus quelques
  messages par seconde pendant la frappe (regroupés toutes les 1 à 2 s, étude 7.2) ; le relais en
  accepte une centaine par seconde.
- **Le délai vient surtout de l'écriture sur la mémoire eMMC** : chaque message est écrit et confirmé
  sur le disque avant l'accusé. Piste pour le lot 7 : `PRAGMA synchronous = NORMAL` (sûr avec le
  journal WAL : une coupure de courant peut perdre les derniers messages, que les appareils renvoient
  grâce aux numéros de séquence, mais n'abîme pas la base).
- **La mémoire comptée par `systemd` inclut le cache disque** de la base, que Debian libère au besoin.
  Le plafond de 256 Mo n'a provoqué aucun arrêt. Avec 4 Go, AdGuard Home et le relais cohabitent sans gêne.
- **La base ne rétrécit pas seule** après effacement (228 Mo après la charge 2). Corrigé : le test de
  charge compacte la base à la fin, et `sillon-relais compacter` le fait à la demande. Au lot 7, le
  compactage des messages (étude 7.3) devra être suivi d'un `VACUUM` périodique.

### Incident : mini PC injoignable par Tailscale après un redémarrage

Après un redémarrage, le mini PC restait visible et « pingable » dans l'app Tailscale, mais refusait
toute connexion arrivant par Tailscale (SSH, page web, ping système). Cause : le mode **« Shields Up »**
de Tailscale, qui bloque tout le trafic entrant. Accès rétabli par le Wi-Fi de la maison, puis
`sudo tailscale set --shields-up=false`. Le relais en dépend : ce réglage est ajouté au guide
(`server/INSTALLATION.md`, « En cas de problème ») et devra être vérifié par le script d'installation du lot 7.

### Autres remarques de l'installation
- Le mini PC sert de DNS à la maison : il ne résout pas lui-même les noms `.ts.net`. Sans gêne pour
  les appareils ; pour un test depuis le mini PC, `curl --resolve` (dans le guide).
- Sous Node.js 24, les tests affichent `ℹ fail 0` (et non `# fail 0`) : guide corrigé.
- Une mise à jour de Node.js par `apt` ne s'applique au relais qu'après `systemctl restart` : guide complété.

### Mesures depuis le téléphone (banc « Relais », app « Sillon (essai) »)

À faire : délai jusqu'au relais, aller-retour vers la tablette, reprise après mode avion, passage
Wi-Fi → 4G, Tailscale coupé, relais redémarré (aucun message perdu ?).

Déjà vérifié sur l'ordinateur (test automatique `src/sync/essai/clientRelais.test.ts`, vrai relais) :
envoi, transmission chiffrée à un autre appareil, file d'attente pendant une coupure du relais,
reconnexion automatique et rattrapage dans l'ordre, sans perte.

## 2. Yjs et branchement de l'éditeur

À mesurer sur le S21 (banc « Synchro : Yjs et éditeur », APK de production du run 45767200996).

Déjà établi :
- **Yjs tourne avec Hermes** à une condition : sa bibliothèque `lib0` cherche un module de tirage au
  hasard (`isomorphic-webcrypto`) absent de React Native. Remplacé par une cale de quelques lignes qui
  utilise libsodium (`src/sync/essai/webcryptoShim.ts`, branchée dans `metro.config.js`), sans dépendance de plus.
- Branchement prototype (`src/sync/essai/yjsBinding.ts`) : une seule opération « supprimer / insérer »
  par frappe (partie commune au début et à la fin), sans couper un émoji ; curseur replacé par les
  positions relatives de Yjs, attaché au caractère à sa gauche.
- Tests sur l'ordinateur : 2 000 textes au hasard retrouvés exactement ; deux appareils qui écrivent
  hors connexion fusionnent au même texte ; curseur au bon endroit après chaque insertion reçue.

## 3. Fonctions libsodium (react-native-libsodium 1.7.0)

À vérifier sur le S21 (banc « Synchro : fonctions libsodium » : présence, valeurs de référence RFC 8032
et RFC 7693, refus attendus, vitesse).

Déjà établi par lecture de la bibliothèque :

| Besoin (étude, section 5) | Fonction | Présente |
| --- | --- | --- |
| Signatures Ed25519 | `crypto_sign_keypair`, `crypto_sign_seed_keypair`, `crypto_sign_detached`, `crypto_sign_verify_detached` | oui |
| Boîtes scellées (envoi de la clé de coffre) | `crypto_box_keypair`, `crypto_box_seal`, `crypto_box_seal_open` | oui |
| Empreintes BLAKE2b (avec ou sans clé) | `crypto_generichash` | oui |
| Dérivation de clés (clé de secours) | `crypto_kdf_derive_from_key`, `crypto_kdf_keygen` | oui |
| Chiffrement des messages | `crypto_aead_xchacha20poly1305_ietf_*` | oui (donnée associée en texte seulement, comme au lot 0) |
| Clé publique Ed25519 → X25519 | `crypto_sign_ed25519_pk_to_curve25519` | oui |
| Clé secrète Ed25519 → X25519 | `crypto_sign_ed25519_sk_to_curve25519` | **non** |

Conséquence : chaque appareil aura **deux paires de clés** (signature et boîte), comme le prévoit déjà
l'étude (5.1). Aucune fonction manquante ne bloque le protocole.

Interopérabilité : un **vecteur partagé** (clé RFC 8032, enveloppe fixe, signature attendue) est vérifié
par les tests de l'app, ceux du relais et le banc « Relais » du téléphone : l'app et le relais signent
exactement les mêmes octets.

## 4. Appairage par QR code (expo-camera)

À faire (étape 5, après accord pour la permission caméra).

## 5. Synchronisation en tâche de fond et batterie

À faire (étape 4).

## Recommandations pour le lot 7 (provisoires)

- Garder l'architecture : relais Node.js sur le mini PC derrière Tailscale Serve, sans pare-feu à ouvrir.
- Relais : `synchronous = NORMAL`, compactage des messages suivi d'un `VACUUM` périodique, vérification
  de « Shields Up » à l'installation.
- Deux paires de clés par appareil (signature Ed25519, boîte X25519).

## Mises à jour proposées pour le cahier des charges

À rédiger en fin de lot.
