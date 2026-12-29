# Tests du lot 4 (insights) sur le Pixel 11

## Étape 1 : banc d'essai du modèle de rédaction (fait le 21 décembre 2026)

Résultat : 4 réponses justes sur 5, rédaction à environ 50 jetons par seconde, chargement en 0,8 s,
cohabitation avec la recherche par le sens vérifiée (vecteurs identiques). Modèle retenu : Luth-LFM2
1.2B Q4_K_M. Tests 3, 5 et 6 non rapportés.

Compte > « Bancs d'essai » > « Modèle de rédaction (lot 4) ». Le banc n'utilise que des notes
fictives. Garder Sillon à l'écran pendant les mesures (ne pas changer d'app).

- [ ] **1. Import.** « Importer le modèle de rédaction (.gguf) », choisir le fichier LFM2.5 1.2B
  Instruct Q4_K_M. Attendu : « Import OK », sa taille et sa **SHA-256** (une longue suite de chiffres
  et de lettres). Capture du journal : je fixerai cette empreinte dans Sillon.
- [ ] **2. Mesure.** « Mesurer : … ». Attendu : 5 tâches, chacune avec « OK » ou « NON », sa vitesse
  et la réponse du modèle, puis une ligne « Bilan ». Capture de tout le journal (faire défiler).
- [ ] **3. Deuxième mesure.** Relancer « Mesurer » une fois (le modèle est souvent plus rapide la
  deuxième fois). Capture de la ligne « Bilan ».
- [ ] **4. Cohabitation.** Le modèle de la recherche par le sens doit être installé. « Vérifier la
  cohabitation avec la recherche par le sens ». Attendu : « Cohabitation : OK ».
- [ ] **5. Ensuite.** Ouvrir une note, vérifier que le bloc « Notes liées » s'affiche comme avant ;
  faire une recherche « Par le sens ».
- [ ] **6. Ressenti.** Pendant la mesure : le téléphone chauffe-t-il ? L'app reste-t-elle utilisable ?
  Une phrase suffit.

Le fichier du modèle reste importé (environ 700 Mo) : il servira à l'étape suivante.

## Étape 2 : moteur, consignes et gardien (banc d'essai mis à jour)

Même écran : Compte > « Bancs d'essai » > « Modèle de rédaction (lot 4) ». Le banc utilise maintenant
les **vraies consignes** et le **vrai gardien** de Sillon, sur des notes fictives. Le modèle déjà
importé est reconnu tout seul (vérification de son empreinte une fois, quelques secondes).

- [ ] **7. Reconnaissance.** À l'ouverture, les boutons « Mesurer… » et « Vérifier la cohabitation… »
  apparaissent sans réimporter le fichier.
- [ ] **8. Mesure.** « Mesurer le modèle de rédaction ». Attendu : 4 tâches (résumé, tags, question
  avec réponse, question sans réponse), chacune « OK » ou « NON (refusée par le gardien…) », puis le
  « Bilan ». Capture de tout le journal.
- [ ] **9. Résumé.** Il ne doit plus commencer par « La personne ».
- [ ] **10. Tags.** Les tags acceptés sont d'un seul mot.
- [ ] **11. Répéter.** Relancer deux fois la mesure : les réponses changent peu ; noter si une tâche
  passe parfois en « NON ».

### Étape 2, deuxième mesure (21 décembre au soir) : fait

Résultat : consigne A 2/6 bonnes réponses et 3/3 bons refus ; B 0/6 et 3/3 ; C 1/6 et 2/3. Les
réponses sont souvent justes mais **sans citation** (« Le prototype est en retard de deux semaines. »),
ou citent la mauvaise note : le modèle de 1,2 milliard de paramètres ne sait pas citer ses sources de
façon fiable. Il est en revanche rapide et juste pour recopier une phrase.

### Étape 2, troisième mesure : « un extrait à la fois »

Nouvelle méthode (consigne D) : Sillon interroge le modèle **note par note**. Pour chaque note, le
modèle recopie la phrase qui répond ou écrit « Non », et **l'app vérifie que la phrase figure bien dans
la note**. La source est ainsi connue par construction, sans que le modèle ait à la citer, et une
phrase inventée est refusée. La réponse montrée sera la phrase trouvée, avec un lien vers sa note.

- [ ] **13. Mesure.** Relancer « Mesurer le modèle de rédaction » (une à deux minutes). Attendu : une
  ligne « Consigne A… » (référence) et une ligne « Consigne D (un extrait à la fois) : x/6 bonnes
  réponses, y/3 bons refus, z fausses pistes ; N s par question », avec le détail des erreurs.
  Capture de tout le journal (faire défiler).

### Étape 2, résultat de la troisième mesure (22 décembre) : fait

Consigne D : **5/6 bonnes réponses, 3/3 bons refus, 0 fausse piste, 2,6 s par question**. Résumé et
tags acceptés. La méthode est retenue pour les questions (étape 4).

## Étape 3 : résumé et tags proposés (menu « … » d'une note)

Dans une note : « … » > **Résumé et tags proposés**. Le modèle de rédaction (déjà importé) est chargé
quand l'écran s'ouvre, puis libéré à la sortie. Il faut au moins une note fictive de quelques lignes
(par exemple : un plan d'entraînement pour un semi-marathon). **Ne mets pas de vraie note dans une
capture d'écran envoyée ici.**

- [ ] **14. Ouverture.** Le menu « … » propose « Résumé et tags proposés ». L'écran affiche d'abord
  « Sillon lit ta note… », puis (quelques secondes) un résumé et des tags.
- [ ] **15. Garder le résumé.** « Garder ce résumé » : message « Résumé gardé avec la note. » ; en
  revenant à la note (mode Lire), le résumé apparaît sous le titre. Le texte de la note n'a pas changé.
- [ ] **16. Tags.** Les tags sont d'un seul mot, tous sélectionnés. Toucher un tag l'écarte. « Ajouter
  N tags à la note » les écrit à la fin du texte (`#mot`) ; ils apparaissent comme tags de la note.
- [ ] **17. Retirer.** Rouvrir l'écran : le résumé gardé est affiché avec « Retirer le résumé gardé ».
- [ ] **18. Note vide / modèle absent.** Une note vide affiche « Cette note est vide… ».
- [ ] **19. Sauvegarde.** Sauvegarder maintenant, puis Compte > Restaurer la sauvegarde : le résumé gardé
  est toujours là (la sauvegarde passe en version 3 ; les anciennes restent lisibles).
- [ ] **20. Mémoire.** Après avoir quitté l'écran, l'app reste fluide (le modèle est libéré).

## Étape 4 : questions sur tes notes (onglet Insights), refaite

La première version ne trouvait presque rien : elle ne lisait que le début de chaque note et dépendait
du modèle de rédaction. Nouvelle méthode : les notes sont découpées en **passages** (jusqu'à la fin),
cherchés par les **mots** et par le **sens**. Sillon montre le texte même des notes, rien n'est rédigé.
Le modèle de rédaction ne sert plus aux questions.

Mesure faite sur ordinateur avec les mêmes fichiers de modèle que le téléphone et des notes fictives
(`src/ai/__fixtures__/ask-fr.ts`) :

| Méthode | Bonnes réponses | Bons refus |
|---|---|---|
| Ancienne (note entière, puis Luth-LFM2) | 7 / 16 | 5 / 5 |
| Nouvelle : bon passage affiché | 16 / 16 | 5 / 5 |
| Nouvelle, questions non utilisées pour les réglages | 10 / 10 | 5 / 5 |

- [ ] **21. Relecture.** Après la mise à jour, ouvrir Insights : « Sillon relit encore tes notes (x sur
  y) » peut s'afficher. Garder l'app ouverte jusqu'à ce que la ligne disparaisse ; noter la durée.
- [ ] **22. Les vins.** Reposer la question sur les vins : la liste doit s'afficher, avec le titre de la note.
- [ ] **23. Autres questions.** En poser cinq dont la réponse est dans tes notes ; noter combien donnent
  le bon passage. Toucher un passage ouvre sa note.
- [ ] **24. Sans réponse.** « Quelle est la capitale de l'Australie ? » : « Je ne sais pas ».
- [ ] **25. Durée.** Temps avant les passages, puis avant la phrase en gras (il n'y en a pas toujours).

## Comparaison Luth / Gemma 4 E2B (banc d'essai)

But : choisir le modèle des résumés, des tags et du futur bilan de la semaine. Les questions n'utilisent
aucun des deux. Les notes du banc sont fictives. Il faut environ 7 Go libres pendant l'import (le
fichier pèse 3 Go et il est copié), puis 3 Go.

Compte > « Bancs d'essai » > « Modèle de rédaction (lot 4) ».

- [ ] **26. Import.** « Importer Gemma 4 E2B pour comparer ». Attendu : « Import OK », puis la version.
  Un fichier `.task` ou `.litertlm` est refusé : il faut un `.gguf`.
- [ ] **27. Comparaison.** « Comparer les deux modèles », Sillon à l'écran. Attendu : un « Bilan » par
  modèle. Capture de tout le journal.
- [ ] **28. Tenue.** Noter si l'app se ferme, si le téléphone chauffe, ou s'il ralentit nettement.

## Questions : « il ne se passe rien » (29 décembre)

Cause non identifiée. L'écran Insights montre maintenant les résultats par les mots tout de suite, puis
ceux par le sens, et une ligne « Diagnostic v2 » (des nombres seulement).

- [ ] **29. Ouverture.** Insights, taper une question, « Demander » : le bouton passe à « Recherche… »
  ou des passages s'affichent.
- [ ] **30. Diagnostic.** Capture de la ligne « Diagnostic v2 » (elle ne contient aucun texte de note).

Résultat (29 décembre, APK 4d2b2c7) : **la question fonctionne sur le Pixel 11** (6 notes relues sur 6,
bon passage, 2 s). Corrigé ensuite : la ligne des tags n'est plus mise en gras ; la ligne « Diagnostic »
est retirée.

## Étape 5 : bilan de la semaine (onglet Insights, sous la question)

- [ ] **31. Bilan.** Il s'affiche sous le bouton « Demander », avec la date du dimanche.
- [ ] **32. Liens.** Toucher un titre ouvre la bonne note.
- [ ] **33. Resté ouvert.** Une case non cochée d'une note intacte depuis deux semaines apparaît ; la cocher puis revenir : elle disparaît.
- [ ] **34. Refaire.** « Refaire le bilan » prend en compte les changements.
- [ ] **35. Question.** Poser une question masque le bilan ; effacer la question le fait revenir.

## Étape 6 : carte d'accueil et écran du modèle de rédaction

- [ ] **36. Carte.** L'accueil annonce le bilan (« Voir le bilan → » ouvre Insights) ; sans bilan, le texte d'attente.
- [ ] **37. Compte.** « Résumés et tags » indique « Modèle installé » ; l'écran s'ouvre.
- [ ] **38. Suppression et réimport** (facultatif) : supprimer le modèle, puis le réimporter depuis cet écran.

Résultat des étapes 5 et 6 (29 décembre, APK 5a8020f) : « c'est bon » sur le Pixel 11 (retour global,
sans détail point par point ; le point 38, facultatif, n'est pas rapporté).
