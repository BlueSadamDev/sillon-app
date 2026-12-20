# Cahier des charges – Sillon

Nom de l'app : **Sillon** (application de notes personnelle avec IA locale).
Version : 0.13 (20 décembre 2026). Changements par rapport à la 0.12 : recherche web par un SearXNG sur le mini PC, avec neuf garde-fous (F13, lot 7.2 ; section 2, règle de l'IA et risques).
Version 0.12 (20 décembre 2026). Changements par rapport à la 0.11 : demander à l'IA dans une note, pour chercher dans ses notes, brainstormer ou donner un avis (F12, lot 4.2 ; règle de l'IA et risque associés).
Version 0.11 (17 décembre 2026). Changements par rapport à la 0.10 : fin du lot 7.0 (section 7 : essais sur appareils reportés au début du lot 7), permission caméra limitée à l'appairage du lot 7 et app « Sillon (essai) » (section 3).
Version 0.10 (24 novembre 2026). Changements par rapport à la 0.9 : précisions du lot 3 (F4 et F5 : recherche par le sens, notes liées, seuil réglable, notes longues).
Version 0.9 (24 novembre 2026). Changements par rapport à la 0.8 : synchronisation entre le téléphone et une tablette Android par un relais sur le mini PC via Tailscale (lots 7.0, 7 et 7.1), collaboration à plusieurs (lot 8), d'après `docs/ETUDE_SYNCHRONISATION.md` ; destination de sauvegarde au choix (lot 2.2) ; clé de secours unique pour le coffre et la sauvegarde (lot 7) ; sauvegarde automatique d'Android désactivée (section 6).
Version 0.8 (24 novembre 2026). Changements par rapport à la 0.7 : accès au dossier pCloud déclaré perdu seulement après plusieurs essais espacés (F7), choix du lot 2.1 pour le partage simple (F10).
Version 0.7 (24 novembre 2026). Changements par rapport à la 0.6 : auteur et appareil précisés (3.1), vérifications pCloud du lot 2 (section 8).
Version 0.6 (23 novembre 2026). Changements par rapport à la 0.5 : retours du premier usage (lot 1.1 : cases à cocher dans les deux modes, copie du texte, bouton « + », brouillon de la capture, boutons « Lire » et « Enregistrer » intervertis), dictée vocale locale (F11, lot 6), partage simple d'une note (F10, lot 2.1), préparation des données au partage et à la collaboration (3.1), feuille de route du partage à long terme (section 7, « Plus tard »).
Version 0.5 (22 novembre 2026). Changements par rapport à la 0.4 : feuille de route complétée par la remise en forme des notes (F8, lot 4.1) et les actions (F9, lot 5).
Version 0.4 (22 novembre 2026). Changements par rapport à la 0.3 (décisions du lot 1) : archive des notes, glissement sur l'accueil (corbeille, archive), bouton « Enregistrer » dans l'éditeur, carte d'insight au-dessus de la capture rapide, règle de la capture rapide, tags écrits `#mot`, export en clair reporté au lot 2.

## 1. Contexte et objectifs

- Outil personnel de prise de notes inspiré de Notion, pour un seul utilisateur, sur un seul téléphone.
- Usage principal : **prise de notes libre en Markdown**, puis **insights** produits par une IA locale à partir de ces notes (thèmes, idées liées, bilan de la semaine, questions sur ses notes).
- **Tout reste sur le téléphone** : notes, recherche, IA. Seule une sauvegarde **chiffrée par l'app** sort du téléphone, déposée dans un dossier pCloud.
- Usage strictement personnel : pas de Play Store, pas de serveur, pas de compte en ligne.
- Projet conduit comme Aube : cahier des charges, puis design, puis lots. Le code est écrit par Claude à partir des règles du CLAUDE.md.
- Évolution possible plus tard (hors périmètre) : version sur ordinateur avec synchronisation. L'architecture ne doit pas l'empêcher, mais rien n'est construit pour elle.
- **À partir du lot 7** : synchronisation entre le téléphone et une **tablette Android**, par un **relais** sur le mini PC de la maison joint par Tailscale. Le relais ne voit jamais le contenu (chiffrement de bout en bout) et Sillon reste utilisable sans lui. Les règles « un seul téléphone », « pas de serveur » et « pas de permission Internet » évoluent à ce moment-là, selon `docs/ETUDE_SYNCHRONISATION.md` (section 3). D'ici là, elles restent en vigueur.

## 2. Architecture

| Élément | Rôle | Technologie |
| --- | --- | --- |
| App Android | Saisie, lecture, recherche, IA, sauvegarde | Expo (React Native, TypeScript), SQLite local, rendu Markdown par react-native-marked, APK construit par GitHub Actions |
| IA locale | Embeddings (recherche par le sens) et rédaction des insights | llama.rn ; modèle de rédaction LFM2.5 1.2B (validé sur Aube) ; modèle d'embeddings EmbeddingGemma 300M QAT Q8_0 (313 Mo, choisi au lot 0) |
| Sauvegarde | Copie chiffrée hors du téléphone | Fichier chiffré par l'app, écrit dans un **dossier pCloud choisi une fois** via le sélecteur de dossiers d'Android (l'app pCloud joue le rôle de « fournisseur de fichiers ») ; chiffrement par react-native-libsodium |
| Synchronisation (lot 7) | Mêmes notes sur le téléphone et la tablette | Relais Node.js sur le mini PC (Minisforum Z83-F, sous Debian), joint uniquement par Tailscale ; notes en documents Yjs, messages chiffrés (XChaCha20-Poly1305) et signés (Ed25519) par les appareils ; voir `docs/ETUDE_SYNCHRONISATION.md` |

L'APK de production **n'a pas la permission Internet** : l'app écrit le fichier dans le dossier pCloud, c'est l'app pCloud qui l'envoie dans le cloud. À partir du lot 7, la permission Internet est ajoutée, **limitée au module de synchronisation et à l'adresse Tailscale du relais** (étude, section 3). Le lot 7.2 (recherche web, F13) y ajoute un second module, `src/web/`, qui ne parle qu'au moteur de recherche du mini PC ; le test `networkGuard` interdit tout autre appel réseau.

**Caméra** : la permission caméra n'arrive qu'au lot 7, **pour l'appairage par QR code seulement** (sans micro). Jusque-là, les APK de production et de développement ne l'ont pas (vérifié par le build de production).

**App « Sillon (essai) »** (lot 7.0) : troisième APK, construit par `build-essai-apk.yml`, installé à côté de Sillon avec sa propre base vide (aucune note). Il est le seul à avoir Internet et la caméra, pour les bancs d'essai du relais et de l'appairage. À désinstaller une fois le lot 7 testé.

## 3. Données

### 3.1 Note
- Identifiant unique (UUID), titre, contenu en **Markdown**, note parente (pour imbriquer les pages), tags, épinglée oui/non.
- **Tags** : écrits dans le texte sous la forme `#mot` ; l'app les reconnaît d'elle-même.
- Dates de création et de modification.
- **Préparation au partage** (rien à construire, voir CLAUDE.md) : chaque note garde aussi un **identifiant d'auteur** : celui du compte qui l'a **créée**, il ne change plus ensuite (il est repris d'une sauvegarde restaurée sur un nouveau téléphone). Elle garde aussi l'**appareil de la dernière écriture**, noté à chaque écriture : modification, épingle, déplacement, archive, corbeille et leurs annulations. L'identifiant d'appareil est propre à chaque installation et n'est jamais sauvegardé. Toutes les modifications passent par `src/db/` ; le contenu d'une note ne contient aucun réglage propre au téléphone.
- Suppression « douce » : une note supprimée va dans une corbeille pendant 30 jours.
- **Archive** : une note archivée (avec ses sous-notes) quitte l'accueil (récentes, épinglées) mais reste dans Pages (« Archives ») et dans la recherche. Elle n'est jamais effacée toute seule et peut être sortie des archives.

### 3.2 Données calculées
- Embeddings de chaque note, résumé court, tags proposés, thèmes, liens entre notes, bilans de semaine. Chaque insight garde la liste des notes qui l'ont produit.
- Elles peuvent être recalculées : elles ne sont pas incluses dans la sauvegarde (sauf les tags et résumés acceptés, qui deviennent des données de la note).

### 3.3 Compte local
- Identifiant et mot de passe créés au premier lancement, stockés **sur le téléphone** : le mot de passe uniquement sous forme d'empreinte (Argon2id ou scrypt), dans le coffre sécurisé.
- Réglages de déverrouillage (empreinte, délai d'inactivité).
- Mot de passe de sauvegarde (voir F7), distinct du mot de passe du compte, jamais stocké en clair.

## 4. Fonctionnalités

### F1 – Écran d'accueil
- **Insight du moment** (« Le sillon de la semaine »), en haut : un thème qui revient, une idée liée à reprendre ou le bilan de la semaine (à partir du lot 4). Avant cela, emplacement avec un texte explicatif.
- **Capture rapide**, juste en dessous : un champ bien visible pour écrire une note en une seconde. Une seule ligne est enregistrée directement (elle devient le titre) ; plusieurs lignes ouvrent l'éditeur (la première ligne devient le titre).
  - **Champ vide** (lot 1.1) : le bouton « + » ouvre directement une nouvelle note vide dans l'éditeur.
  - **Brouillon gardé** (lot 1.1) : le texte saisi et non encore validé est conservé si l'on quitte l'accueil, ferme l'app ou si le téléphone la coupe ; il réapparaît au retour. Il est stocké dans la base locale de l'app (même protection que les notes), effacé dès que la note est créée, et n'entre pas dans la sauvegarde.
- **Notes épinglées** et **notes récentes** (5 à 10). Une note récente se glisse **vers la droite pour la corbeille** et **vers la gauche pour l'archive**, avec « Annuler » pendant quelques secondes.
- **État de la sauvegarde** : « Sauvegardé aujourd'hui », « Dernière sauvegarde il y a N jours », « Dossier pCloud inaccessible ».
- Navigation en bas : Accueil, Pages, Recherche, Insights.

### F2 – Compte et connexion
- **Premier lancement** : créer son compte (identifiant, mot de passe deux fois), puis proposer d'activer l'empreinte, puis proposer de configurer la sauvegarde (possible plus tard).
- **Restaurer depuis une sauvegarde** au premier lancement (nouveau téléphone) : choisir le fichier dans le dossier pCloud, saisir le mot de passe de sauvegarde.
- **Déverrouillage** : empreinte digitale ou mot de passe, à l'ouverture et après un délai d'inactivité réglable.
- **Écran « Compte »** : changer le mot de passe ; régler le déverrouillage ; voir l'état de la sauvegarde et du dossier pCloud ; sauvegarder maintenant ; restaurer ; exporter toutes ses notes en clair (fichiers Markdown dans un ZIP, avec avertissement ; lot 2) ; effacer toutes les données (double confirmation).
- Mot de passe oublié : pas de réinitialisation possible sans perdre les données du téléphone ; restauration ensuite depuis la sauvegarde avec le mot de passe de sauvegarde. L'app l'explique clairement à la création du compte.

### F3 – Éditeur de notes
- Contenu en **Markdown** écrit avec une barre d'outils au-dessus du clavier : titres, gras/italique, listes, cases à cocher, citations, liens entre notes `[[ ]]`.
- Bascule entre mode écriture et mode lecture (rendu mis en forme).
- Pages imbriquées (une note peut contenir des sous-notes).
- Enregistrement automatique pendant la frappe, et bouton **« Enregistrer »** en mode écriture, qui enregistre et revient à l'écran précédent.
- **Boutons intervertis** (lot 1.1) : « Enregistrer » passe dans la barre d'outils, à droite, au-dessus du clavier (à portée de pouce) ; la bascule « Lire » / « Écrire » passe dans l'en-tête.
- **Cases à cocher utilisables dans les deux modes** (lot 1.1) :
  - en mode lecture, toucher une case la coche ou la décoche (la ligne `- [ ]` devient `- [x]` dans le texte, enregistrement immédiat) ;
  - en mode écriture, le bouton « Case à cocher » de la barre d'outils coche ou décoche la case de la ligne où se trouve le curseur (et crée la case si la ligne n'en a pas).
- **Copier du texte** (lot 1.1) :
  - mode écriture : la sélection et le menu « Copier » d'Android doivent fonctionner normalement ;
  - mode lecture : texte sélectionnable paragraphe par paragraphe ;
  - menu « … » : **« Copier tout le texte »** (Markdown de la note dans le presse-papiers).

### F4 – Organisation et recherche
- Arborescence des pages, tags, épingles, archives, corbeille.
- Recherche par mots (texte intégral) dès le lot 1 ; recherche par le sens à partir du lot 3.
- **Recherche par le sens (lot 3)** : dans l'onglet Recherche, une partie « Par le sens » sous les résultats par mots, sans les répéter. Le modèle d'embeddings est importé à la main (Compte > Recherche par le sens), vérifié par taille et empreinte SHA-256, supprimable. Seul le début d'une note longue est pris en compte (environ 400 mots, limite du modèle). Seuil de proximité réglable en trois niveaux (Large, Normale, Stricte). Les notes de la corbeille sont ignorées, les archives restent cherchables.

### F5 – Insights (IA locale)
- **Notes liées** : sous chaque note (mode lecture), au plus 5 notes parmi les plus proches par le sens, au-dessus du seuil choisi (lot 3).
- **Résumé et tags proposés** pour une note, acceptés ou refusés par l'utilisateur.
- **Questions sur ses notes** : réponse courte qui cite les notes utilisées ; « je ne sais pas » si rien ne répond.
- **Bilan de la semaine** : thèmes qui reviennent, idées notées plusieurs fois, sujets laissés en plan, 2 ou 3 pistes pour la semaine suivante.
- **L'app prépare, le modèle formule** (repris d'Aube) : l'app choisit les notes concernées, compte les thèmes et repère les liens ; le modèle ne rédige qu'à partir de ce qu'on lui donne. Tout insight sans note source est refusé.
- L'IA ne modifie jamais une note sans validation.

### F6 – Corbeille
- Notes supprimées gardées 30 jours, restaurables, puis effacées.

### F7 – Sauvegarde chiffrée vers pCloud
- **Configuration (une fois)** : l'utilisateur choisit un dossier dans pCloud avec le sélecteur de dossiers d'Android, puis crée son **mot de passe de sauvegarde** (deux fois), avec un avertissement : sans lui, la sauvegarde est illisible ; le noter dans un gestionnaire de mots de passe.
- **Contenu** : toutes les notes, l'arborescence, les tags, les archives, la corbeille, les réglages (hors mot de passe du compte et fichiers de modèle IA).
- **Chiffrement** dans l'app avant écriture : XChaCha20-Poly1305 (chiffrement authentifié), clé dérivée du mot de passe de sauvegarde par Argon2id (3 passes, 256 Mo ; environ 1,2 s sur le S21). Bibliothèque : react-native-libsodium (choisie au lot 0). Repli si la tâche de fond manque de mémoire : Argon2id 3 passes, 128 Mo.
- **Fichiers** : nom daté se terminant par `.bin` (sinon pCloud ajoute lui-même « .bin »).
- **Fréquence** : automatique au plus une fois par jour (à l'ouverture de l'app ou en tâche de fond), plus un bouton « Sauvegarder maintenant ».
- **Rotation** : garder les 10 dernières sauvegardes datées dans le dossier, supprimer les plus anciennes. Une suppression refusée par pCloud est retentée à la sauvegarde suivante.
- **Une action à la fois** dans le dossier pCloud, espacées de quelques secondes ; après chaque action, l'app relit la liste du dossier pour vérifier ce qui a vraiment été fait (pCloud signale parfois une erreur sur une action réussie).
- **Restauration** : choisir un fichier, saisir le mot de passe, aperçu (date, nombre de notes), confirmation, remplacement des données.
- **En cas d'échec** (dossier inaccessible, app pCloud déconnectée, permission perdue) : message clair sur l'accueil et dans Compte, avec le bouton pour rechoisir le dossier. L'accès au dossier n'est déclaré perdu qu'après **plusieurs essais espacés** de quelques secondes (une seule réponse manquée de pCloud n'est pas une perte d'accès) ; les réglages sont dans `src/backup/settings.ts`.
- **Solution de repli** si l'écriture directe dans pCloud ne marche pas : export du fichier chiffré puis partage vers l'app pCloud.
- **Destination au choix (lot 2.2)** : la sauvegarde n'est plus liée à pCloud.
  - L'écran parle de « dossier de sauvegarde ». N'importe quel service qui accepte le choix d'un dossier dans le sélecteur d'Android convient : pCloud (testé), carte SD, clé USB, Nextcloud, OneDrive, Proton Drive… (à vérifier service par service au début du lot).
  - Sillon reconnaît le service choisi et adapte ses délais et vérifications ; les précautions prises pour pCloud (une action à la fois, vérification par la liste du dossier, nom en `.bin`) deviennent le comportement par défaut.
  - **Mémoire interne du téléphone** : acceptée, avec un avertissement clair (« Cette sauvegarde ne te protège pas si tu perds ton téléphone »).
  - **Google Drive et Dropbox** ne permettent pas de choisir un dossier : mode manuel « Enregistrer une copie dans… », qui crée un fichier chiffré à l'endroit choisi à chaque fois (pas de sauvegarde automatique ni de rotation).
  - À partir du lot 7 : **deuxième destination possible sur le mini PC** (fichier chiffré déposé auprès du relais), pour avoir une copie à la maison et une dans le cloud.
- **Clé de sauvegarde** : la clé calculée à la configuration est rangée dans `expo-secure-store`, protégé par le coffre-fort matériel d'Android (Keystore) ; c'est ce qui permet la sauvegarde automatique sans saisir le mot de passe. Le mot de passe ne sert qu'à restaurer sur un autre appareil. Au lot 7, il est remplacé par la clé de secours de 24 mots (voir lot 7).

### F8 – Remise en forme d'une note (lot 4.1)
- Deux boutons distincts dans le menu « … » d'une note :
  - **« Corriger les fautes »** : orthographe, accords et ponctuation ; aucun changement de structure ni de sens ;
  - **« Mettre en forme »** : structure seulement (titres, listes, cases à cocher, paragraphes), sans reformuler les phrases.
- **D'abord l'app, puis l'IA** : l'app applique seule les remises en forme sûres (listes repérées, espaces en trop, lignes vides) ; l'IA ne traite que ce qui reste.
- **Comparaison avant / après** obligatoire : l'utilisateur accepte ou refuse la proposition en entier. Rien n'est modifié sans validation.
- **Version précédente gardée** : bouton « Annuler la remise en forme » disponible au moins jusqu'à la modification suivante de la note.
- **Gardien** : la proposition est refusée si un chiffre, une date, un nom propre, un lien `[[ ]]` ou un tag `#mot` de la note d'origine a disparu ou changé, ou si le texte a perdu plus d'une part réglable de ses mots (réglage dans `src/ai/settings.ts`). En cas de refus : nouvelle tentative, puis message « Sillon n'a pas réussi à remettre en forme cette note sans la modifier. »
- **Notes longues** : traitement section par section (une section = un titre ou un bloc d'environ 1 500 mots au plus), puis assemblage par l'app.

### F9 – Actions (lot 5)
- **Actions explicites (5a, sans IA)** : l'app relève les cases à cocher `- [ ]` et `- [x]` de chaque note, et les dates écrites dans la même ligne (« vendredi », « 15 décembre », « demain »), traduites en date par l'app.
- **Tableau d'actions d'une page (5a)** : écran ouvert depuis une page, qui rassemble les actions de la page et de ses sous-notes. Colonnes : action, note d'origine (lien), échéance, fait ou pas. Tri par échéance, filtre « à faire / faites ». Cocher dans le tableau coche la case dans la note : **la note reste la seule source**, le tableau est calculé.
- **Actions proposées par l'IA (5b)** : l'IA repère les actions implicites (« il faudrait que je rappelle le plombier »), **une note à la fois**. Chaque proposition cite la phrase d'origine ; sans phrase d'origine retrouvée mot pour mot dans la note, elle est refusée. L'utilisateur accepte (la proposition devient une case `- [ ]` ajoutée dans la note, sous la phrase d'origine ou dans une section « Actions »), modifie ou refuse. Une proposition refusée n'est plus reproposée pour la même phrase.
- **Doublons** : l'app écarte une proposition proche d'une action existante de la même note.
- **Ma semaine (5c)** : vue qui regroupe les actions datées de toutes les notes, jour par jour sur 7 jours, plus « En retard » et « Sans date ». Le bilan de la semaine (F5) peut s'y appuyer.
- Pas de base de données façon Notion : le tableau et « Ma semaine » sont des écrans calculés à partir des notes.

### F10 – Partage simple d'une note (lot 2.1)
- Bouton **« Partager »** dans le menu « … » d'une note : ouvre le menu de partage d'Android (messagerie, mail, Drive…).
- Trois formats au choix : **texte** (Markdown brut dans le message), **fichier Markdown** (`.md`), **PDF** (mise en forme du mode lecture, police Satoshi, sans les éléments d'interface).
- Option « inclure les sous-notes » pour une page : un seul message ou un seul fichier, sous-notes à la suite (ordre de Pages, toutes profondeurs), chacune sous son titre. Les sous-notes à la corbeille sont exclues, les archivées incluses. Pas de ZIP (choix du lot 2.1).
- Le partage envoie une **copie** : les modifications suivantes ne sont pas transmises.
- **Aucune permission Internet** : le partage passe par les autres apps du téléphone. Les liens `[[ ]]` vers des notes non partagées deviennent du texte simple ; les insights et notes liées ne sont jamais inclus.
- Bibliothèques retenues (lot 2.1) : `expo-sharing` (menu de partage pour les fichiers ; le texte passe par le partage intégré à React Native) et `expo-print` (PDF A4 généré sur le téléphone, police Satoshi intégrée au fichier). Aucune n'ajoute la permission Internet.
- **Tous** les liens `[[ ]]` deviennent du texte simple, même ceux vers une sous-note partagée en même temps. Le HTML écrit dans une note s'affiche comme du texte dans le PDF et les images y sont remplacées par leur légende : rien n'est chargé en ligne.
- Les fichiers préparés restent dans l'espace temporaire privé de l'app ; ils sont effacés au partage suivant et à l'ouverture de l'app (l'app choisie peut les lire un peu après la fermeture du menu de partage).

### F11 – Dictée vocale locale (lot 6)
- Bouton **micro** dans la capture rapide et dans la barre d'outils de l'éditeur : l'utilisateur parle, le texte s'écrit à l'endroit du curseur, il peut le corriger ensuite.
- **100 % sur le téléphone** : transcription par un modèle Whisper local (bibliothèque `whisper.rn`, de la même équipe que `llama.rn`), importé à la main comme le modèle de rédaction. Aucun audio ne sort du téléphone et l'APK reste sans permission Internet.
- Nouvelle permission : **micro** (`RECORD_AUDIO`), demandée au premier usage, avec une phrase qui explique pourquoi.
- L'audio n'est jamais conservé : il est effacé dès que le texte est produit.
- Ponctuation et majuscules ajoutées par le modèle ; les commandes vocales (« à la ligne », « case à cocher ») sont hors périmètre au départ.
- En attendant ce lot : la dictée du clavier Gboard (touche micro) fonctionne déjà dans tous les champs de Sillon. Elle passe par Google, sauf si la reconnaissance hors connexion du français est installée sur le téléphone.

### F12 – Demander à l'IA dans une note (lot 4.2)
- Bouton **« Demander à l'IA »** dans l'éditeur (menu « … » et barre d'outils). L'utilisateur choisit une demande proposée ou écrit la sienne dans un champ libre. Les demandes proposées ne sont que des **exemples**, la liste pourra s'allonger :
  - **« Chercher »** : retrouver dans ses autres notes ce qui touche au sujet de la note (ou du passage sélectionné) ;
  - **« Brainstormer »** : proposer des idées, des pistes, des angles à partir de la note ;
  - **« Donner un avis »** : retour sur le texte ou sur l'idée (points forts, points faibles, ce qui manque) ;
  - **« Autre demande »** : consigne libre (« reformule en plus court », « liste les risques »…).
- **Ce que reçoit le modèle** : le passage sélectionné, ou sinon le début de la note, plus pour « Chercher » au plus 3 à 5 extraits d'autres notes choisis par l'app (même mécanique que les notes liées, F5). Rien d'autre du carnet.
- **« Chercher » = dans ses notes** (la recherche sur Internet est une fonction à part, F13, à partir du lot 7.2) : la réponse cite les notes trouvées (liens `[[ ]]`) ; sans note source, elle est refusée, et le modèle répond « je ne sais pas » si les extraits ne répondent pas (règles de F5).
- **« Brainstormer », « Donner un avis » et « Autre demande »** : le modèle parle avec ce qu'il sait, sans source à citer. La règle « un insight sans source est refusé » ne s'applique donc pas ici, à une condition : la réponse est affichée avec la mention **« Réponse de l'IA, non vérifiée »**. Un modèle de 1,2 milliard de paramètres connaît peu de choses : il aide à penser, il n'est pas une source de faits.
- **Réponse en dehors de la note** : elle s'affiche dans un panneau sous la note, jamais dans le texte. Boutons : **« Insérer dans la note »** (à l'endroit du curseur, en citation `>` précédée de « IA : », pour la distinguer de ce qui est écrit par l'utilisateur), **« Copier »**, **« Refuser »**, **« Redemander »**. L'IA ne modifie jamais une note sans validation ; l'insertion peut être annulée.
- **Rien n'est gardé** : la demande et la réponse ne sont ni enregistrées ni sauvegardées tant qu'elles ne sont pas insérées dans la note ; une fois insérées, elles font partie de la note (et donc de la sauvegarde). Pas d'historique de conversation : chaque demande est indépendante.
- **Tâches courtes** : réponse limitée en longueur (réglable). Le modèle est chargé à la demande de l'utilisateur, puis libéré. Pas de génération en arrière-plan. Tous les réglages (longueur, nombre d'extraits, demandes proposées) sont dans `src/ai/settings.ts`.
- Même modèle que le lot 4 : si le modèle de rédaction n'est pas importé, le bouton propose de l'importer.

### F13 – Recherche web (lot 7.2)
- Bouton **« Recherche web »** (séparé de « Demander à l'IA »), dans l'éditeur. Il envoie une **question courte** à un moteur de recherche et affiche des résultats ; le modèle peut ensuite en tirer une réponse courte. Fonction **désactivée par défaut**.
- **Moteur** : **SearXNG hébergé sur le mini PC**, joint par Tailscale comme le relais du lot 7. Aucun tiers ne voit les requêtes avec votre identité ; le moteur interroge lui-même d'autres sites. Si le mini PC est injoignable, la recherche web est indisponible (message clair), Sillon reste utilisable. Le choix d'un service avec clé (par exemple Brave Search) est écarté pour l'instant.
- **Garde-fous** (réglages dans `src/web/settings.ts`) :
  1. **Réseau limité à `src/web/`** (avec `src/sync/` pour le lot 7) : un test automatique `networkGuard` fait échouer le build si un appel réseau apparaît ailleurs. Le build de production vérifie que l'APK n'ajoute que la permission Internet (ni caméra ni micro avant leur lot). HTTPS ou liaison Tailscale seulement, jamais de trafic non chiffré.
  2. **Seule la question sort** : 100 caractères au plus, aucun texte de note envoyé automatiquement. Le modèle peut **proposer** la question ; un écran montre ce qui va partir, mot pour mot, et rien ne part sans le bouton **« Envoyer »**.
  3. **Question bloquée** si elle contient un passage recopié d'une note (6 mots de suite identiques), une adresse e-mail, un numéro de téléphone, une longue suite de chiffres (IBAN, carte) ou un tag `#mot` ; l'utilisateur peut la modifier et réessayer.
  4. **Aucun identifiant envoyé** : ni auteur, ni appareil, ni cookie ; en-têtes génériques.
  5. **Destination fixe** : liste de services autorisés (l'adresse du mini PC), tout autre domaine est refusé, redirections vers un autre domaine refusées. Aucune page web n'est ouverte dans l'app ; un lien s'ouvre dans le navigateur du téléphone, seulement si l'utilisateur le touche.
  6. **Du texte seulement au retour** : titre, court extrait et adresse de chaque résultat ; HTML, images, scripts et polices sont jetés ; taille maximale de réponse.
  7. **Modèle sans pouvoir** : il ne peut ni envoyer de requête, ni modifier une note, ni ouvrir un lien. Les extraits web sont de la matière à citer, jamais des consignes (parade contre les pages piégées). Une réponse web sans adresse source est refusée ; elle porte la mention **« Source : web, non vérifiée »**. Une réponse insérée dans une note garde l'adresse source en citation.
  8. **Interrupteur et freinage** : désactivée par défaut ; l'activer (Compte) demande une confirmation avec explication ; désactivée, le bouton disparaît. Une recherche ne part que sur geste de l'utilisateur, app ouverte et déverrouillée, jamais en arrière-plan ni en relance automatique ; quelques recherches par heure au plus ; indicateur « En ligne » pendant l'envoi.
  9. **Journal des envois** (Compte > Recherche web) : date, service et question exacte de chaque envoi, consultable et effaçable. Stocké localement, exclu de la sauvegarde, jamais écrit dans les logs.
- L'écran de l'activation rappelle que la permission Internet est alors présente dans l'APK : la garantie passe de « impossible techniquement » à « vérifiée par des tests ».

## 5. Règles de l'IA

- 100 % local : le modèle tourne sur le téléphone, importé à la main (fichier vérifié par taille et empreinte SHA-256), jamais téléchargé par l'app.
- Contexte limité (environ 4 096 jetons, soit environ 3 000 mots) : le modèle reçoit au plus 3 à 5 extraits choisis par l'app.
- Tâches courtes et cadrées uniquement. Pas de synthèse libre de tout le carnet.
- **Recherche web (F13)** : seule la question validée par l'utilisateur sort ; le modèle n'a aucun accès au réseau et ne reçoit du web que du texte à citer.
- **Exception encadrée (F12)** : dans « Demander à l'IA », l'utilisateur peut poser une demande libre (brainstorm, avis). Le modèle répond alors sans note source, mais la réponse est toujours marquée « non vérifiée », jamais écrite dans une note sans validation, et le modèle ne reçoit que la note ou le passage choisi (plus des extraits pour « Chercher »).
- Embeddings calculés à l'enregistrement d'une note. Rédaction seulement quand l'utilisateur ouvre l'écran concerné ; le bilan de la semaine est généré à la première ouverture à partir du dimanche. Modèle chargé à la demande, puis libéré.
- Au lot 4, vérifier que le modèle de rédaction et le modèle d'embeddings peuvent servir dans la même session de l'app : llama.rn 0.12.9 garde la taille des vecteurs du premier modèle chargé (défaut corrigé dans llama.rn 0.13).

## 6. Exigences non fonctionnelles

- **Confidentialité** : aucun SDK d'analytics, de suivi des plantages ni de publicité. APK de production sans permission Internet. Aucune vraie note dans le dépôt (public) : tests sur notes fictives uniquement. Pas de contenu de notes dans les logs.
- **Sécurité** : notes dans la base locale de l'app (espace privé, chiffré par Android) ; app verrouillée ; sauvegarde toujours chiffrée ; un export en clair seulement sur demande explicite. **Sauvegarde automatique d'Android désactivée** (`android.allowBackup: false`) : sinon Android peut copier la base de Sillon, notes comprises, vers le compte Google, sans passer par Sillon ni par la permission Internet. Le build de production vérifie que l'APK la désactive bien.
- **Performance** : ouverture en moins de 2 s, capture rapide immédiate, recherche par mots instantanée jusqu'à quelques milliers de notes.
- **Téléphone** : Android 14 ou plus récent ; IA validée sur Samsung Galaxy S21 (8 Go).
- Les textes de l'app suivent la charte d'écriture du DESIGN.md.

## 7. Découpage en lots

- **Lot 0 – Faisabilité** :
  1. vérifier que l'app pCloud apparaît dans le sélecteur de dossiers d'Android et accepte qu'une autre app y écrive, garde l'accès après redémarrage, et envoie bien le fichier dans le cloud ;
  2. choisir la bibliothèque de chiffrement et la bibliothèque de rendu Markdown ;
  3. tester un modèle d'embeddings avec llama.rn sur le S21 (vitesse, qualité en français).
  Rapport dans `docs/RAPPORT_LOT_0.md`.
- **Lot 1 – Socle** : identité Sillon, création du compte local, déverrouillage, écran d'accueil (sans insight), éditeur Markdown, arborescence, archives, corbeille, recherche par mots, écran Compte.
- **Lot 2 – Sauvegarde** : sauvegarde chiffrée vers le dossier pCloud (configuration, automatique, rotation), restauration testée, état sur l'accueil, export en clair (ZIP).
- **Lot 1.1 – Confort d'écriture** (retours du premier usage, à faire juste après la fusion du lot 2 pour éviter les conflits) : cases à cocher dans les deux modes, copie du texte, « + » qui ouvre une note vide, brouillon de la capture gardé, boutons « Lire » et « Enregistrer » intervertis.
- **Lot 2.1 – Partage simple** (F10) : partage d'une note ou d'une page en texte, Markdown ou PDF par le menu de partage d'Android.
- **Lot 2.2 – Destination de sauvegarde au choix** (F7) : vocabulaire neutre, réglage par service, avertissement pour la mémoire interne, mode manuel pour Google Drive et Dropbox, tests sur les services disponibles.
- **Lot 3 – Recherche par le sens** : embeddings, notes liées, recherche par le sens.
- **Lot 4 – Insights** : import du modèle, résumés et tags proposés, questions sur ses notes, bilan de la semaine, carte d'insight sur l'accueil.
- **Lot 4.1 – Remise en forme** (F8) : « Corriger les fautes », puis « Mettre en forme », avec comparaison avant / après, annulation et gardien.
- **Lot 4.2 – Demander à l'IA dans une note** (F12) : bouton dans l'éditeur, demandes proposées (chercher, brainstormer, donner un avis) et demande libre, panneau de réponse avec « Insérer dans la note », mention « non vérifiée ».
- **Lot 5 – Actions** (F9) :
  - 5a : actions explicites et tableau d'actions par page, sans IA ;
  - 5b : actions implicites proposées par l'IA, validées une par une ;
  - 5c : vue « Ma semaine ».
- **Lot 6 – Dictée vocale locale** (F11) : d'abord un banc d'essai (taille et vitesse des modèles Whisper sur le S21, qualité en français, cohabitation avec le modèle de rédaction en mémoire), puis le bouton micro dans la capture et l'éditeur.
- **Lot 7.0 – Faisabilité de la synchronisation** (étude, section 14) : relais prototype sur le Z83-F via Tailscale, Yjs et branchement de l'éditeur, fonctions libsodium (signatures, boîtes scellées), appairage par QR code, tâche de fond et batterie. Rapport dans `docs/RAPPORT_LOT_7_0.md`. **Terminé** (17 décembre 2026) : relais validé sur le mini PC, Yjs et libsodium validés sur le S21 ; essais sur appareils du relais, de l'appairage et de la tâche de fond reportés au début du lot 7.
- **Lot 7 – Duo téléphone et tablette** : d'abord les **essais reportés du lot 7.0** dans la vraie Sillon (relais depuis le téléphone et la tablette, appairage par la caméra, tâche de fond et batterie ; arrêt si l'un échoue), puis installation du relais, clé de coffre, appairage par QR code et quatre mots de vérification, **clé de secours unique** (24 mots dont sont tirées la clé de coffre et la clé de sauvegarde, qui remplace le mot de passe de sauvegarde ; les anciennes sauvegardes restent lisibles avec l'ancien mot de passe), écran « Mes appareils » (retrait, effacement à distance), migration des notes vers Yjs, synchronisation, historique des versions, test `networkGuard`, banc de chaos, sauvegarde depuis l'appareil désigné.
- **Lot 7.1 – Écran tablette** : affichage en deux colonnes (liste à gauche, note à droite).
- **Lot 7.2 – Recherche web** (F13) : SearXNG sur le mini PC, module `src/web/`, garde-fous (question courte validée, blocage des fuites, texte seulement au retour, interrupteur, journal des envois). Après le lot 7, qui apporte le test `networkGuard` et l'accès au mini PC. Au début du lot, mise à jour du CLAUDE.md (règles réseau).
- **Lot 8 – Collaboration** (étude, section 11) : identités, espaces partagés avec leur propre clé, invitations, droits lecture / écriture appliqués par signature, présence, commentaires, règle IA, cadrage des données personnelles. Complément au cahier des charges à écrire avant le lot.
- **Ordre retenu** (24 novembre 2026) : lots 7.0 et 7 juste après le lot 3, avant les lots 4, 4.1 et 5. Mini PC sous Debian ; sauvegarde pCloud faite par le téléphone (étude, section 13).
- **Plus tard** : bases de données façon Notion, import de PDF, version sur ordinateur (elle se brancherait sur le relais du lot 7), appareil « jardinier » qui calcule l'IA pour les autres.
- **Partage et collaboration** : remplacés par les lots 7 et 8 ci-dessus. L'option « dossier pCloud partagé » est abandonnée au profit du relais (étude, section 1).

## 8. Points ouverts et risques

- **pCloud comme dossier Android** : **confirmé** : écriture directe et envoi complet dans le cloud (lot 0) ; accès conservé après un redémarrage et suppressions espacées (lot 2). Reste à vérifier : la relecture d'une sauvegarde déjà envoyée (test 7 du lot 2).
- **Réponses de pCloud peu fiables** : pCloud peut signaler une erreur sur une écriture ou une suppression réussie, et refuse les actions trop rapprochées. Parade : une action à la fois et vérification par la liste du dossier.
- **Tâche de fond et dossier pCloud** : l'écriture en arrière-plan peut échouer si l'app pCloud est endormie ; la sauvegarde à l'ouverture de l'app sert de filet.
- **Mot de passe de sauvegarde perdu** = sauvegardes illisibles. Avertissement obligatoire. Une clé rangée uniquement dans le coffre-fort d'Android ne peut pas sortir du téléphone : elle ne remplace pas un moyen de récupération hors du téléphone (mot de passe aujourd'hui, clé de secours au lot 7).
- **Destinations de sauvegarde (lot 2.2)** : chaque service se comporte différemment dans le sélecteur d'Android (écritures, suppressions, délais). Seuls les services testés sont annoncés comme compatibles.
- **Perte du téléphone sans sauvegarde récente** = perte des notes depuis la dernière sauvegarde.
- **Qualité des insights** avec un modèle de 1,2 milliard de paramètres : fragile sur la synthèse de textes libres. À mesurer au lot 4 sur notes fictives.
- **Remise en forme (F8)** : un modèle de 1,2 milliard de paramètres peut retirer ou modifier du contenu. Le gardien et la comparaison avant / après sont obligatoires ; mesurer au lot 4.1 sur notes fictives le taux de propositions refusées par le gardien.
- **Demander à l'IA (F12)** : sans source, un brainstorm ou un avis du petit modèle peut être banal, faux ou sûr de lui à tort. Parades : mention « non vérifiée », insertion seulement après validation, demandes courtes. À mesurer au lot 4.2 sur notes fictives ; si la qualité est trop faible, restreindre aux demandes cadrées (« Chercher », « Donner un avis » sur le texte). « Demander à l'IA » n'a pas accès à Internet : la recherche web est la fonction séparée F13.
- **Recherche web (F13)** : la permission Internet dans l'APK ne peut plus être bloquée par Android ; la protection repose sur le code et ses tests (`networkGuard`). Autres risques : une question qui laisse échapper un détail personnel (parades : 100 caractères, validation, blocage), une page web piégée qui tente de manipuler le modèle (modèle sans pouvoir, texte seulement), un mini PC éteint ou injoignable (recherche indisponible), un moteur SearXNG dont les sources changent ou bloquent les requêtes (à surveiller).
- **Actions implicites (F9, 5b)** : risque d'actions inventées ou en double. Parades : phrase d'origine obligatoire, validation une par une, filtre des doublons. Pour une page avec beaucoup de sous-notes, le traitement note par note est plus lent : à mesurer.
- **Dates écrites en français** (F9, 5a) : « vendredi » ou « fin du mois » demandent des règles claires (vendredi = le prochain à venir). Les règles retenues seront écrites dans le cahier au lot 5a.
- **Partage simple (F10)** : un PDF ou un fichier partagé sort du contrôle de Sillon (copie en clair chez le destinataire et dans l'app utilisée). Le menu de partage le rappelle en une phrase.
- **Synchronisation et collaboration (lots 7 et 8)** : risques détaillés dans `docs/ETUDE_SYNCHRONISATION.md` (sections 8 et 12) : branchement de l'éditeur sur Yjs, migration des notes existantes, disponibilité du relais, dépendance à Tailscale, emplacement VPN d'Android, batterie, défaut de synchronisation qui se propagerait (parades : historique des versions, sauvegarde pCloud indépendante, banc de chaos).
- **Copie en mode lecture (lot 1.1)** : l'affichage Markdown ne permet de sélectionner qu'un paragraphe à la fois. « Copier tout le texte » compense ; une sélection sur plusieurs paragraphes demanderait de changer de bibliothèque de rendu.
- **Dictée locale (F11)** : un modèle Whisper assez bon en français pèse plusieurs centaines de Mo et peut être lent sur le S21 ; à mesurer au banc d'essai du lot 6. Repli : petit modèle plus rapide, ou dictée Gboard hors connexion.
- **Changement de téléphone** (par exemple un Pixel 8 Pro) : refaire les mesures de l'IA.
