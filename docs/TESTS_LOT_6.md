# Tests du lot 6 (dictée vocale) sur le Pixel 11

## Étape 1 : banc d'essai

Compte > « Bancs d'essai » > « Dictée vocale (lot 6) ». Phrases fictives uniquement.

Fichiers à télécharger sur le téléphone, depuis https://huggingface.co/ggerganov/whisper.cpp/tree/main :
`ggml-small-q5_1.bin` (190 Mo) et `ggml-large-v3-turbo-q5_0.bin` (574 Mo).

- [ ] **1. Import** des deux fichiers : « Import OK » pour chacun.
- [ ] **2. Micro.** « Enregistrer » : Android demande l'autorisation ; accepter.
- [ ] **3. Cinq phrases.** Les lire une par une (« Arrêter et transcrire », puis « Phrase suivante »).
- [ ] **4. Clavier.** En mode avion, dicter les mêmes phrases avec le micro du clavier, et noter le résultat.
- [ ] **5. Cohabitation.** « Vérifier la cohabitation » : « OK ».
- [ ] **6. Ressenti.** Attente supportable ? Le téléphone chauffe-t-il ? Une capture du journal.

### Premier essai (30 décembre) : échec de toutes les transcriptions

Import, enregistrement (16 000 Hz) et cohabitation : OK. Cause probable de l'échec : l'adresse du fichier
son (`file:/…`), mal lue par `whisper.rn` ; corrigé. Le petit modèle importé était la version anglaise
(`ggml-small.en-q5_1.bin`) : il faut `ggml-small-q5_1.bin`.
