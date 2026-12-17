# Tests du lot 7.0 sur le Samsung S21 (et la tablette)

> **17 décembre 2026 :** A et B faits. C et D **reportés au début du lot 7**, à refaire dans la vraie
> Sillon (décision de l'utilisateur) ; ces listes servent de base.

Deux APK, construits depuis la branche `lot-7-0-faisabilite-synchro` :
- **APK de production** (artefact `sillon-apk`, run 45767200996) : s'installe par-dessus Sillon et garde
  les notes. Les bancs n'y touchent pas. Sert aux parties A et B (sans réseau).
- **APK « Sillon (essai) »** (artefact `sillon-essai-apk`) : s'installe **à côté** de Sillon, avec une base
  vide. Sert à la partie C (réseau). À installer sur le téléphone **et** sur la tablette.

Les bancs sont dans **Compte > Bancs d'essai**. Pour chaque banc, renvoyer une capture du journal :
il ne contient que des mesures. Renvoyer aussi « oui / non » et les messages affichés, jamais le
contenu d'une vraie note, ni l'adresse du relais.

## A. Fonctions libsodium (APK de production, téléphone)

- [x] **A1. Présence.** « Synchro : fonctions libsodium » > « Fonctions présentes ». Attendu :
  15 sur 16, seule absente `crypto_sign_ed25519_sk_to_curve25519`.
- [x] **A2. Exactitude.** (14 sur 15 : la donnée associée en octets est toujours refusée, comme au lot 0.) « Résultats exacts et refus attendus ». Attendu : toutes les lignes « OK »,
  sauf peut-être la dernière (« donnée associée en octets »), qui dira si la limite du lot 0 existe toujours.
- [x] **A3. Vitesse.** « Mesurer la vitesse » : capture du journal.

## B. Yjs et éditeur (APK de production, téléphone)

- [x] **B1. Mesure automatique.** « Synchro : Yjs et éditeur » > « Mesurer la frappe automatique ».
  Attendre la fin des 4 tailles (jusqu'à 1 minute pour 200 000 caractères). Capture du journal ;
  attendu « mêmes textes : oui » et « curseur gardé : oui » à chaque taille.
- [x] **B2. Frappe réelle, 50 000 caractères.** Ouvrir l'éditeur d'essai à 50 000, démarrer le faux
  appareil, taper normalement environ 1 minute à un endroit du texte, puis « Comparer les deux appareils ».
  Noter : la frappe est-elle fluide ? le curseur saute-t-il quand un mot arrive ? une lettre se perd-elle ?
  Attendu : « Deux appareils identiques : oui » et « Mots reçus encore présents : N sur N ».
- [x] **B3. Frappe réelle, 200 000 caractères.** Même essai. Noter si la frappe ralentit.
- [x] **B4. Frappe rapide et suppressions.** À 10 000 caractères, faux appareil actif : taper vite,
  effacer des mots entiers, coller un paragraphe. Mêmes vérifications qu'en B2.

## C. Relais (APK « Sillon (essai) », téléphone et tablette, Tailscale allumé)

Avant de commencer : sur le mini PC, `sillon-relais code` donne un code d'installation (valable
15 minutes, une seule fois). Il en faut un pour le téléphone, un autre pour la tablette.

- [ ] **C1. Signature partagée.** « Synchro : relais (réseau) » > « Vérifier la signature partagée avec
  le relais ». Attendu : « oui ».
- [ ] **C2. Adresse refusée.** Saisir une adresse qui n'est pas en `.ts.net` (par exemple `exemple.com`)
  puis « Se connecter ». Attendu : message d'adresse refusée, aucune connexion.
- [ ] **C3. Premier contact.** Saisir l'adresse du relais et un code, « Se connecter ». Attendu :
  « Connecté ». Recommencer sur la tablette avec un autre code. Puis, sur le mini PC,
  `sillon-relais etat` : 2 appareils autorisés.
- [ ] **C4. Code refusé.** Sur un appareil déjà autorisé, rien à faire. Pour vérifier le refus :
  désinstaller puis réinstaller « Sillon (essai) » sur la tablette (nouvelle clé), se connecter **sans**
  code. Attendu : « Connexion fermée (code 4003 : appareil inconnu) ». Se reconnecter ensuite avec un
  nouveau code.
- [ ] **C5. Délai.** Téléphone : « Mesurer le délai ». Capture du journal. À faire deux fois : en Wi-Fi
  à la maison, puis en 4G (Wi-Fi coupé).
- [ ] **C6. Aller-retour vers la tablette.** Tablette : « Mode écho : ON ». Téléphone : « Mesurer
  l'aller-retour vers l'autre appareil ». Capture du journal (en Wi-Fi, puis en 4G sur le téléphone).
- [ ] **C7. Mode avion.** Téléphone : « Envoi continu : ON ». Attendre 20 s, passer en mode avion
  30 s, puis le couper. Attendu : « Reconnecté après … s de coupure », puis « en attente » revient à 0
  et « envoyés » = « accusés ». Noter le temps de reconnexion après la fin du mode avion.
- [ ] **C8. Wi-Fi → 4G.** Envoi continu actif, couper le Wi-Fi (le téléphone passe en 4G). Même
  vérification qu'en C7.
- [ ] **C9. Tailscale coupé.** Envoi continu actif, couper Tailscale 30 s puis le rallumer. Même vérification.
- [ ] **C10. Relais redémarré.** Envoi continu actif, sur le mini PC : `sudo systemctl restart sillon-relais`.
  Même vérification.
- [ ] **C11. Rattrapage.** Tablette déconnectée (« Se déconnecter »), téléphone : envoi continu 1 minute.
  Puis tablette : « Se connecter », « Rattraper : tout redemander au relais ». Attendu : le nombre
  de messages reçus est au moins égal au compteur « accusés » du téléphone (il compte aussi les
  messages des essais précédents).
- [ ] **C12. Relais toujours aveugle.** Sur le mini PC, `sillon-relais etat` : des messages et leur
  taille, rien d'autre. `sudo journalctl -u sillon-relais -n 30` : seulement des lignes de démarrage
  et de compteurs.

## D. Appairage par QR code (APK « Sillon (essai) », téléphone et tablette)

Sillon (essai) → « Bancs d'essai » → « Synchro : appairage par QR code », sur les deux appareils.
Aucun réseau n'est utilisé : le Wi-Fi peut même être coupé.

- [ ] **D1. Permission caméra.** Tablette : « Je suis le nouvel appareil » (un QR code s'affiche).
  Téléphone : « Je suis l'appareil déjà installé », puis « Autoriser la caméra ». Attendu : Android
  demande l'accès à la caméra **seulement** (pas au micro). Accepter.
- [ ] **D2. Premier scan.** Téléphone : « Ouvrir la caméra et scanner », viser le QR code de la tablette.
  Attendu : le code est lu en quelques secondes (le journal donne le temps), puis le téléphone affiche
  quatre mots, une empreinte et son propre QR code.
- [ ] **D3. Deuxième scan.** Tablette : « Ouvrir la caméra et scanner », viser le QR code du téléphone.
  Attendu : la tablette affiche **les mêmes quatre mots et la même empreinte** que le téléphone.
- [ ] **D4. Garder la clé.** Tablette : « Les mots sont identiques : garder la clé reçue ».
- [ ] **D5. Mauvais code.** Recommencer, et sur le téléphone scanner un autre QR code (n'importe
  lequel, par exemple sur un emballage). Attendu : « Code refusé », rien ne plante.
- [ ] **D6. Lisibilité.** Noter dans quelles conditions le scan marche mal (peu de lumière, écran de
  la tablette à faible luminosité, distance). Une phrase suffit.
- [ ] **D7. Ni caméra ni appairage ailleurs.** Dans la vraie Sillon : pas de bouton « appairage » dans
  les bancs d'essai, et dans Réglages Android → Applis → Sillon → Autorisations : pas de caméra.

Envoie-moi des captures du journal des deux appareils (D2 et D3).

## E. Tâche de fond et batterie

Non construit : reporté au lot 7 (rapport, section 5).

## À la fin

- Sur le mini PC : `sillon-relais compacter`.
- « Sillon (essai) » peut être gardée pour la suite du lot, ou désinstallée (elle ne contient aucune note).
