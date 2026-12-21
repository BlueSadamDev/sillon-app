# Tests du lot 4 (insights) sur le Samsung S21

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

### Étape 2, deuxième mesure (21 décembre au soir)

Première mesure de l'étape 2 : 3 acceptées sur 4. Le résumé (à la première personne) et les tags sont
bons ; la question qui a une réponse a reçu « Je ne sais pas » à tort. Le banc compare donc maintenant
**trois formulations de la consigne** sur 9 questions (6 avec réponse, 3 sans).

- [ ] **12. Mesure.** Relancer « Mesurer le modèle de rédaction » (environ une minute). Attendu : trois
  lignes « Consigne A / B / C : x/6 bonnes réponses, y/3 bons refus », avec le détail des erreurs.
  Capture de tout le journal (faire défiler). Je garderai la meilleure formulation.
