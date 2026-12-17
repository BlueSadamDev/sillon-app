# Rapport du lot 7.0 – Faisabilité de la synchronisation

État au 17 décembre 2026 : **lot 7.0 terminé.** Relais installé et mesuré sur le mini PC ; Yjs et
libsodium mesurés sur le S21 (APK de production, run GitHub 45767200996) : **les deux principaux risques
sont levés.** Les bancs « Relais » et « Appairage par QR code » sont construits (app « Sillon (essai) »,
APK construit, run 50050554983) mais **pas testés sur le téléphone** : à la demande de l'utilisateur, ces
essais sont **reportés au lot 7**, dans la vraie Sillon. La tâche de fond n'a pas été mesurée (section 5).

### En bref

| Point de l'étude (section 14) | Résultat | Où |
| --- | --- | --- |
| 1. Relais sur le mini PC | **validé** sur le mini PC (mémoire, délai, redémarrages, AdGuard) ; essais depuis le téléphone reportés au lot 7 | section 1 |
| 2. Yjs et éditeur | **validé** sur le S21 (frappe fluide, curseur gardé, jusqu'à 200 000 caractères) | section 2 |
| 3. libsodium | **validé** sur le S21 (toutes les fonctions utiles, deux écarts contournés) | section 3 |
| 4. Appairage par QR code | banc construit et testé sur l'ordinateur ; essai sur appareils reporté au lot 7 | section 4 |
| 5. Tâche de fond et batterie | non mesuré, reporté au lot 7 | section 5 |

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
  charge compacte la base à la fin, et `sillon-relais compacter` le fait à la demande
  (vérifié sur le mini PC : 228 Mo → 32 Kio, relais et Tailscale Serve revenus seuls). Au lot 7, le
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

**Non faites : reportées au lot 7** (décision de l'utilisateur, 17 décembre 2026 : tester directement
dans la vraie Sillon). Le banc et sa liste de tests restent disponibles (`docs/TESTS_LOT_7_0.md`, C1 à
C12) : délai jusqu'au relais, aller-retour vers la tablette, reprise après mode avion, passage
Wi-Fi → 4G, Tailscale coupé, relais redémarré (aucun message perdu ?).

Déjà vérifié sur l'ordinateur (test automatique `src/sync/essai/clientRelais.test.ts`, vrai relais) :
envoi, transmission chiffrée à un autre appareil, file d'attente pendant une coupure du relais,
reconnexion automatique et rattrapage dans l'ordre, sans perte.

## 2. Yjs et branchement de l'éditeur

Samsung S21, APK de production (run 45767200996), moteur **Hermes**, 17 décembre 2026.

### Mesure automatique (banc « Yjs et éditeur »)

1 922 frappes simulées par taille (lettres au curseur, effacements, déplacements, collages de
200 caractères), et une insertion d'un « faux deuxième appareil » toutes les 50 frappes.

| Texte | Frappe (comparaison + opération Yjs) | Modification reçue (curseur compris) | Modification envoyée | État Yjs / texte | Encodage / relecture de l'état | Mêmes textes, curseur gardé |
| --- | --- | --- | --- | --- | --- | --- |
| 1 000 car. | médiane 0,25 ms, 95 % < 0,35 ms, pire 4,05 ms | médiane 0,19 ms, pire 0,47 ms | 27 octets | 15 Kio / 6 Kio | 2,8 / 4,6 ms | oui, oui |
| 10 000 car. | médiane 0,72 ms, 95 % < 0,85 ms, pire 1,97 ms | médiane 0,27 ms, pire 0,52 ms | 27 octets | 24 Kio / 15 Kio | 3,7 / 4,1 ms | oui, oui |
| 50 000 car. | médiane 2,86 ms, 95 % < 3,11 ms, pire 6,54 ms | médiane 0,37 ms, pire 1,12 ms | 30 octets | 66 Kio / 54 Kio | 6,5 / 4,3 ms | oui, oui |
| 200 000 car. | médiane 11 ms, 95 % < 12 ms, pire 15 ms | médiane 0,56 ms, pire 8,75 ms | 30 octets | 216 Kio / 200 Kio | 16 / 5,7 ms | oui, oui |

### Frappe réelle (éditeur d'essai, faux appareil qui insère un mot toutes les 2 s)

50 000 et 200 000 caractères, frappe rapide avec effacements et collage à 10 000 caractères :
**frappe fluide, pas de saut du curseur, aucune lettre perdue**, deux appareils identiques
(retour de l'utilisateur, tests B2 à B4).

### Constats
- **Le premier risque du lot 7.0 est levé** : Yjs tourne avec Hermes, la frappe reste fluide et le
  curseur reste en place quand une modification arrive d'un autre appareil.
- Le temps d'une frappe **augmente avec la longueur du texte** (0,25 ms à 1 000 caractères, 11 ms à
  200 000). Il vient de la comparaison des deux textes, qui relit le texte entier à chaque frappe ;
  l'opération Yjs elle-même est négligeable (une modification reçue reste sous 1 ms). À 200 000
  caractères (une note d'une centaine de pages), on reste sous les 16 ms d'une image à l'écran.
  Piste pour le lot 7 : partir de la position du curseur pour ne comparer que la zone modifiée.
- **Petits messages** : une frappe produit une modification Yjs d'environ 30 octets (avant
  chiffrement et arrondi de taille). L'état Yjs complet pèse à peine plus que le texte (+ 8 % à
  200 000 caractères après 1 922 frappes).
- Yjs demande une cale pour le tirage au hasard sous React Native (voir ci-dessous) : elle fonctionne.

### Mise en place
- Yjs tourne avec Hermes à une condition : sa bibliothèque `lib0` cherche un module de tirage au
  hasard (`isomorphic-webcrypto`) absent de React Native. Remplacé par une cale de quelques lignes qui
  utilise libsodium (`src/sync/essai/webcryptoShim.ts`, branchée dans `metro.config.js`), sans dépendance de plus.
- Branchement prototype (`src/sync/essai/yjsBinding.ts`) : une seule opération « supprimer / insérer »
  par frappe (partie commune au début et à la fin), sans couper un émoji ; curseur replacé par les
  positions relatives de Yjs, attaché au caractère à sa gauche.
- Tests sur l'ordinateur : 2 000 textes au hasard retrouvés exactement ; deux appareils qui écrivent
  hors connexion fusionnent au même texte ; curseur au bon endroit après chaque insertion reçue.

## 3. Fonctions libsodium (react-native-libsodium 1.7.0)

Samsung S21, APK de production (run 45767200996), 17 décembre 2026 (banc « Synchro : fonctions libsodium »).

- **Présence** : 15 fonctions sur 16 ; absente : `crypto_sign_ed25519_sk_to_curve25519` (déjà repéré
  par lecture de la bibliothèque).
- **Exactitude** : 14 vérifications sur 15 réussies. Valeurs de référence retrouvées (Ed25519 RFC 8032,
  BLAKE2b RFC 7693, dérivation de clé calculée sur l'ordinateur) ; tous les refus attendus ont lieu
  (signature d'un autre appareil, message modifié, boîte scellée abîmée ou pour un autre appareil,
  message chiffré déplacé). Seul « non » : la **donnée associée en octets** est toujours refusée
  (limite du lot 0) ; l'enveloppe passe donc son en-tête en texte, ce qui suffit.

| Opération (S21) | Temps moyen |
| --- | --- |
| Paire de clés Ed25519 | 0,061 ms |
| Signature Ed25519 (1 Kio) | 0,032 ms |
| Vérification Ed25519 (1 Kio) | 0,039 ms |
| Paire de clés X25519 | 0,012 ms |
| Boîte scellée (32 octets) / ouverture | 0,038 / 0,028 ms |
| BLAKE2b-256 (1 Kio / 64 Kio) | 0,002 / 0,057 ms |
| Dérivation de clé (`crypto_kdf`) | 0,001 ms |
| XChaCha20-Poly1305 (1 Kio / 64 Kio) | 0,003 / 0,135 ms |

Constat : **toutes les fonctions du protocole sont là et justes, et leur coût est négligeable** (moins
de 0,2 ms par message, même de 64 Kio).

Fonctions par besoin :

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

Permission caméra accordée par l'utilisateur pour **« Sillon (essai) » seulement** : les workflows de
production et de développement la retirent, et celui de production vérifie l'APK final (« ERREUR : l'APK
de production contient la permission caméra »). Le micro est retiré de tous les APK.

Ce qui est construit (banc « Synchro : appairage par QR code », sans réseau) :
1. le **nouvel appareil** affiche un QR code « rejoindre » : sa clé de signature, une clé de boîte tirée
   au sort pour l'appairage, un identifiant d'appairage (≈ 130 caractères) ;
2. l'**appareil déjà installé** le scanne, calcule **quatre mots de vérification** (empreinte BLAKE2b des
   deux clés de signature et de l'identifiant, liste de 256 mots), puis affiche un QR code « réponse » :
   sa clé de signature et la **clé de coffre scellée** pour le nouvel appareil (≈ 200 caractères) ;
3. le nouvel appareil le scanne, calcule les mêmes mots, ouvre la clé scellée et la garde **seulement si
   l'utilisateur confirme que les mots sont identiques**. Une empreinte de la clé s'affiche des deux côtés.

| Élément | Choix |
| --- | --- |
| Lecture | `expo-camera` (`CameraView`, codes QR seulement), 58.0.14 |
| Dessin du QR code | `qrcode` 1.5.4, dessiné sur l'appareil (aucune image ni police en ligne), niveau de correction M |
| Code concerné | `src/sync/essai/pairing.ts`, `src/app/essai-appairage.tsx`, `src/components/QrCode.tsx` |

Vérifié sur l'ordinateur (`pairing.test.ts`, `privacy.test.ts`) : le format se relit exactement, un code
étranger ou abîmé est refusé, les deux appareils trouvent les mêmes mots et d'autres si une clé change, la
caméra n'est utilisée que par cet écran. Sur le S21 : bundle construit, fonctions libsodium utilisées
vérifiées (section 3). **Non vérifié : la lecture réelle par la caméra** (temps de scan, lumière, distance),
reportée au lot 7 (tests D1 à D7).

## 5. Synchronisation en tâche de fond et batterie

**Non mesuré : reporté au lot 7.** Ce que l'on sait déjà :
- La sauvegarde quotidienne du lot 2 utilise déjà `expo-background-task` (au plus une fois toutes les
  15 minutes selon Android, en pratique moins souvent) : le mécanisme fonctionne dans Sillon.
- La synchronisation prévue (étude 7.2) n'ouvre la connexion **que quand l'app est à l'écran** ; la tâche
  de fond ne ferait qu'un court échange (envoyer ce qui attend, rattraper le reste) puis fermerait la
  connexion. Le coût de calcul est négligeable (sections 2 et 3 : moins d'1 ms par message).
- Reste à mesurer au lot 7 : fréquence réelle de la tâche de fond sur le S21 (avec l'optimisation de
  batterie de Samsung), durée d'un échange par Tailscale, consommation sur une journée (Réglages >
  Batterie). Si la tâche de fond s'avère trop rare, la synchronisation à l'ouverture suffit pour l'usage
  prévu (un téléphone et une tablette, rarement utilisés en même temps).

## Recommandations pour le lot 7

**Conclusion : la synchronisation prévue par l'étude est faisable avec les outils choisis.** Aucun
résultat ne demande de changer d'architecture.

Architecture et relais :
- Garder le relais Node.js sur le mini PC derrière **Tailscale Serve** (aucun port à ouvrir, certificat
  automatique), écoute sur `127.0.0.1` seulement, service `systemd` durci. Le prototype `server/` peut
  servir de base (protocole, signatures, codes d'installation à usage unique, tests).
- Relais : `PRAGMA synchronous = NORMAL` ; compactage des messages suivi d'un `VACUUM` périodique ;
  vérification de « Shields Up » par le script d'installation ; aucune donnée de contenu dans les journaux
  (déjà le cas : seulement démarrage, arrêt et compteurs).

Clés et messages :
- **Deux paires de clés par appareil** (signature Ed25519, boîte X25519) : la conversion de clé secrète
  manque dans react-native-libsodium.
- En-tête des messages passé **en texte** comme donnée associée (limite de react-native-libsodium).
- Garder l'enveloppe du prototype (arrondi de taille, XChaCha20-Poly1305, signature de l'en-tête et du
  contenu) et le **vecteur partagé** app ↔ relais dans les tests.

Éditeur et Yjs :
- Garder le branchement « comparaison début / fin + positions relatives » ; partir de la position du
  curseur pour que le coût d'une frappe ne dépende plus de la longueur de la note.
- Garder la cale de tirage au hasard (`webcryptoShim.ts`) : pas de dépendance de plus.

Appairage :
- Reprendre le banc : deux QR codes, quatre mots, clé de coffre scellée, confirmation obligatoire.
  Prévoir une liste de mots plus longue (2 048 mots, comme la clé de secours) pour que quatre mots
  suffisent à détecter un intrus.

**Essais reportés, à faire au début du lot 7 dans la vraie Sillon** (avant la migration des notes vers Yjs) :
1. relais depuis le téléphone et la tablette : délai, reprise après mode avion, Wi-Fi → 4G, Tailscale
   coupé, relais redémarré, aucun message perdu (tests C1 à C12) ;
2. appairage réel par la caméra (tests D1 à D7) ;
3. tâche de fond et batterie sur une journée (section 5).

Si l'un de ces essais échoue, s'arrêter et revoir le point concerné avant d'aller plus loin.

## Mises à jour proposées pour le cahier des charges

Appliquées dans `docs/CAHIER_DES_CHARGES.md` (version 0.11, validée par l'utilisateur le 17 décembre 2026) :
1. **Section 7, lot 7.0** : ajouter « terminé, rapport `docs/RAPPORT_LOT_7_0.md` ; essais sur appareils
   du relais, de l'appairage et de la tâche de fond reportés au début du lot 7 ».
2. **Section 7, lot 7** : ajouter en tête « essais reportés du lot 7.0 (relais depuis les appareils,
   appairage par caméra, tâche de fond et batterie) ».
3. **Permission caméra** : préciser qu'elle arrive au lot 7, pour l'appairage seulement (pas de micro).
   Jusque-là, seule l'app « Sillon (essai) » l'a.
4. **App « Sillon (essai) »** : mentionner cette troisième app (bancs réseau, sans note), installée à
   côté de Sillon et à désinstaller une fois le lot 7 testé.
