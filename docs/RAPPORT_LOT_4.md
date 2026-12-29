# Rapport du lot 4 – Insights

État au 29 décembre 2026 : fonctions construites ; bilan de la semaine, carte d'accueil et écran du modèle
de rédaction **à tester sur le Pixel 11** ([TESTS_LOT_4.md](TESTS_LOT_4.md)). Ce rapport ne contient que
des mesures sur notes fictives.

## Ce que fait le lot

| Fonction | Comment | Modèle utilisé |
|---|---|---|
| Résumé et tags proposés (menu « … » d'une note) | Propositions à accepter ou refuser, vérifiées par un gardien | Rédaction |
| Questions sur ses notes (Insights) | Passages des notes, cherchés par les mots et par le sens | Recherche par le sens |
| Bilan de la semaine (Insights) | Échos, resté ouvert, à redécouvrir | Recherche par le sens (vecteurs déjà calculés) |
| Carte « Le sillon de la semaine » (accueil) | Une phrase tirée du bilan | Aucun |

## Modèle de rédaction

Luth-LFM2 1.2B (Q4_K_M, 697 Mo), importé à la main (Compte > Résumés et tags) : environ 50 jetons par
seconde sur le Pixel 11, chargement en 0,8 s, cohabitation vérifiée avec la recherche par le sens.
Gemma 4 E2B a été ajouté au banc d'essai pour comparer ; la comparaison n'est pas encore faite.

## Ce qui a changé en cours de route

- **Questions** : la première version (le modèle recopiait une phrase de chaque note) ne trouvait presque
  rien. Elle ne lisait que le début des notes. La recherche par passages a donné 16/16 sur les notes
  fictives (contre 7/16) et fonctionne sur le téléphone (6 notes, 2 s).
- **Bilan** : les thèmes comptés et les pistes rédigées prévus au départ apportaient peu. Le bilan montre
  ce qu'on n'aurait pas retrouvé seul, sans texte rédigé (cahier des charges 0.13).

## Limites connues

- La recherche montre des passages, elle ne répond pas à « quel est le meilleur ? ».
- Le bilan reste vide tant que les notes ont moins de deux semaines.
- Les seuils de proximité ont été réglés sur des notes fictives : à ajuster à l'usage
  (`src/ai/settings.ts`).
- Reste dans le code l'ancienne méthode des questions (non utilisée) : à retirer avec le banc d'essai.
