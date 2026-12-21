# Tests du lot 4 (insights) sur le Samsung S21

## Étape 1 : banc d'essai du modèle de rédaction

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
