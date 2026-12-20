# Tests de l'étape 7a (vraie Sillon, téléphone S21 et tablette)

> **20 décembre 2026 :** tests mis de côté jusqu'à l'achat de la tablette (janvier 2027).
> APK construit (run GitHub 50159802002), pas encore testé.

Étape 7a du lot 7 : les essais reportés du lot 7.0 se font maintenant **dans la vraie Sillon** (APK de
production). Rien ne change pour les notes : les bancs n'utilisent que des contenus fictifs ou des
octets au hasard, chiffrés sur l'appareil. **Si un test échoue, on s'arrête là** et on en parle.

## Préparation

1. Installer l'APK de production sur le **téléphone** (mise à jour : les notes sont gardées) et sur la
   **tablette** (créer un compte ; pas besoin de vraies notes).
2. Tailscale allumé sur les deux appareils.
3. Les bancs sont dans Compte > « Bancs d'essai ».
4. Sillon (essai) peut être désinstallée : elle ne sert plus.

## A. Règles de l'APK

- [ ] **A1. Permissions.** Réglages Android > Applis > Sillon > Autorisations : caméra (« non
  autorisée » tant que le test D1 n'est pas fait) et rien d'autre de nouveau. Le build a déjà vérifié la
  liste exacte (Internet, caméra et les permissions d'avant).
- [ ] **A2. Rien d'autre ne change.** Ouvrir quelques notes, faire une recherche, « Sauvegarder
  maintenant » : tout marche comme avant.

## C. Relais (« Synchro : relais (réseau) »)

Avant de commencer : sur le mini PC, `sillon-relais code` donne un code d'installation (valable
15 minutes, une seule fois). Il en faut un pour le téléphone, un autre pour la tablette.

- [ ] **C1. Signature partagée.** « Synchro : relais (réseau) » > « Vérifier la signature partagée avec
  le relais ». Attendu : « oui ».
- [ ] **C2. Adresse refusée.** Saisir une adresse qui n'est pas en `.ts.net` (par exemple `exemple.com`)
  puis « Se connecter ». Attendu : message d'adresse refusée, aucune connexion.
- [ ] **C3. Premier contact.** Saisir l'adresse du relais et un code, « Se connecter ». Attendu :
  « Connecté ». Recommencer sur la tablette avec un autre code. Puis, sur le mini PC,
  `sillon-relais etat` : 2 appareils autorisés.
- [ ] **C4. Code refusé.** Sur la **tablette seulement** (elle n'a pas de vraie note) : Compte >
  « Effacer toutes les données » (cela efface aussi les clés d'essai), recréer un compte, puis se
  connecter au relais **sans** code. Attendu : « Connexion fermée (code 4003 : appareil inconnu) ».
  Se reconnecter ensuite avec un nouveau code.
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

## D. Appairage par QR code (« Synchro : appairage par QR code »)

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
- [ ] **D7. Caméra seulement.** Réglages Android > Applis > Sillon > Autorisations : la caméra
  (autorisée), **pas de micro**, pas de position, pas de contacts.

## E. Tâche de fond et batterie (« Synchro : tâche de fond et batterie », téléphone)

Le téléphone doit déjà être connecté au relais (C3).

- [ ] **E1. Échange à la main.** « Faire un échange maintenant ». Attendu : « Échange : ok » avec une
  durée en ms.
- [ ] **E2. Démarrer.** « Démarrer la tâche de fond ». Attendu : « Tâche de fond : inscrite ».
  Ensuite, **ne plus ouvrir Sillon** pendant au moins 24 heures (usage normal du téléphone, Tailscale
  allumé, Sillon peut être fermée).
- [ ] **E3. Résumé.** Le lendemain : « Afficher le résumé des réveils ». Capture du journal.
  Attendu : plusieurs réveils, la plupart réussis. L'écart entre deux réveils dit si Samsung laisse
  la tâche tourner.
- [ ] **E4. Batterie.** Réglages > Batterie > Utilisation de la batterie (sur 24 h) : capture de la
  ligne Sillon (pourcentage) et, si visible, de Tailscale.
- [ ] **E5. Arrêter.** « Arrêter la tâche de fond ».

## Ce qu'il faut m'envoyer

Captures des journaux : C1, C3 (avec `sillon-relais etat`), C5 à C11, D2 et D3 (les deux appareils),
E1, E3 et E4. Une phrase pour D6. Le résultat de C12.
