# Accidents de la route : indicateurs

Site statique et interactif pour explorer les accidents corporels de la circulation routière en France.
Le visiteur choisit un point de vue, compose son tableau de bord à partir d'un catalogue de 42 indicateurs,
règle la période et le territoire (France, régions, outre-mer compris), et lit chaque visuel avec une aide (définition, formule, lecture).
Une page à part, « Liste des indicateurs » (adresse du site suivie de `#indicateurs`), présente tous les indicateurs avec un bref résumé, qu'ils soient ou non sur le tableau de bord.
Il peut replier la bibliothèque et personnaliser l'apparence (6 palettes de couleurs validées, 4 mises en forme) ; ces choix sont mémorisés dans son navigateur.

**Phase 2 (état actuel) : données réelles de l'ONISR, 2019 à 2025** (data.gouv.fr, Licence Ouverte), 382 721 accidents corporels.
Les personnes tuées de 2023 (3 398) et de 2024 (3 432) correspondent aux bilans publiés de l'ONISR (métropole et outre-mer). Les autres années restent à comparer.
La **phase 1** (données fictives, `donnees/fictif/`) reste utilisable pour tester le rendu : `Regenerer-les-donnees.bat`.

## Voir le site

Double-cliquer sur `Lancer-le-site.bat` (démarre un petit serveur local et ouvre le navigateur ; fermer sa fenêtre pour l'arrêter).
Ou, dans un terminal :

```powershell
cd site
python -m http.server 8080
```

puis ouvrir http://127.0.0.1:8080. Ouvrir `index.html` directement dans le navigateur ne suffit pas : les données sont des fichiers JSON chargés par le site.

## Régénérer les données

Prérequis : Python 3.10 ou plus et `pip install -r requirements.txt` (DuckDB).
Ou double-cliquer sur `Regenerer-les-donnees.bat`. Sinon :

```powershell
python construction/generer_fictif.py   # donnees/fictif/*.csv (déterministe : même graine, mêmes fichiers)
python construction/construire.py       # site/data/*.json, environ 20 s
```

`construire.py` charge les quatre tables dans DuckDB, exécute chaque requête de `calculs/`, fait des contrôles
(clés orphelines, codes hors dictionnaire, tués par mois = tués par année, sommes des régions = total...) et **s'arrête
sans rien écrire** si un contrôle échoue.

## Comment c'est construit

```
donnees/fictif/*.csv  ->  DuckDB  ->  calculs/<ID>.sql  ->  site/data/<ID>.json  ->  site (JavaScript pur)
```

- Aucun calcul dans l'interface, aucun visuel propre à un indicateur : le site affiche des JSON déjà calculés avec un moteur générique (`site/js/visuels.js`, un rendu par type de visuel).
- Chaque indicateur est une requête SQL (`calculs/`) et une entrée du catalogue (`construction/catalogue.json`).
- Chaque fichier `site/data/<ID>.json` contient une « tranche » par territoire et par période (France + 24 régions + 107 départements, chaque année + toutes les années), donc le site ne fait que choisir la bonne tranche.
- Types de visuels : chiffre clé, jauge, courbe, barres, classement cumulé, histogramme, barres empilées, carte de chaleur, entonnoir, liste classée (tri et filtre, utilisée pour les communes).
- Territoires : France, 24 régions et 107 départements. Le choix du territoire propose les régions puis les départements ; la liste des communes se limite au département choisi. Les régions comptent les 5 DROM et 6 collectivités d'outre-mer (Saint-Pierre-et-Miquelon, Saint-Barthélemy, Saint-Martin, Wallis-et-Futuna, Polynésie française, Nouvelle-Calédonie).

## Ajouter un indicateur

1. Écrire `calculs/<ID>.sql`. Il utilise les tables `acc` (un accident par ligne), `usg` (un usager), `veh` (un véhicule), le dictionnaire `dico`, et le marqueur `{{filtre}}` (période et territoire choisis). Les colonnes à renvoyer dépendent du type de visuel :
   - `chiffre`, `jauge` : `valeur`
   - `courbe` : `x`, `y` (et `serie` pour plusieurs courbes)
   - `barres`, `colonnes`, `pareto`, `entonnoir` : `cat`, `valeur` (et `nd` vrai pour les « non renseigné », comptés à part)
   - `empile` : `cat`, `serie`, `valeur`
   - `chaleur` : `ligne`, `col`, `valeur`
   - `carte` : `region`, `valeur`
   - `liste` : des colonnes libres dont les alias sont les titres affichés (la première est le libellé) ; une colonne `_pied` vraie marque la ligne de total épinglée en bas
2. Ajouter son entrée dans `construction/catalogue.json` (identifiant, famille, nom, résumé `resume` d'une ou deux phrases simples pour la page « Liste des indicateurs », définition, formule, unité, sens favorable, visuel, taille, colonnes sources, notes).
3. Relancer `python construction/construire.py`.

## Données réelles (phase 2)

Les 28 fichiers (4 par année, 2019 à 2025) sont dans `donnees/officiel/` sous le nom `<type>-AAAA.csv` (`caracteristiques`, `lieux`, `usagers`, `vehicules`), avec `SOURCE.json`. Reconstruire : `Reconstruire-donnees-officielles.bat` (environ 3 minutes).

Ce que les vrais fichiers imposent, et comment le chargement (`construction/vues.sql`) s'y adapte :
- Séparateur `;`, champs entre guillemets, UTF-8, virgule décimale pour les coordonnées, heure `HH:MM`.
- La clé de l'accident s'appelle `Accident_Id` dans le fichier 2022 et `Num_Acc` dans les autres années.
- Le département de 2019 n'a pas son zéro initial pour les départements 1 à 9 : il est complété.
- `-1` (non renseigné) apparaît pour des variables où le document ne le prévoit pas : il est ajouté au dictionnaire. Les codes 7 et 8 de `actp` ne sont pas documentés (aucun indicateur ne s'en sert).
- **À partir de 2023, la table des lieux contient plusieurs lignes par accident** (une par voie concernée). On garde la première ligne de chaque accident dans le fichier ; sans cela, les accidents étaient comptés 1,3 fois. Un contrôle compare désormais le nombre d'accidents de la table de travail à celui du fichier des caractéristiques.
- Le champ `voie` est saisi librement (« 86 », « A13 », « AUTOROUTE A15 », « RN 104 », « N/A ») : l'axe est le premier numéro trouvé, précédé de A ou N selon la catégorie de route ; sans numéro lisible, l'accident est compté dans « Numéro non renseigné ».

**Communes.** La liste vient du Code officiel géographique de l'INSEE (millésime 2026, Licence Ouverte) : fichiers bruts dans `donnees/officiel/insee/`, transformés par `python construction/preparer_communes.py` en `donnees/officiel/communes.csv` (35 508 communes, arrondissements de Paris, Lyon et Marseille, outre-mer, et 493 communes disparues depuis 2019 par fusion).

**Choisir une commune.** Quand un département est sélectionné, une liste déroulante « Commune » apparaît à côté de « Territoire » (toutes les communes du département qui ont eu au moins un accident). Les données communales sont dans `site/data/communes/<département>.json`, chargé seulement à ce moment-là. Seuls les indicateurs dont les effectifs ont un sens à cette échelle sont fournis : les cinq chiffres clés (accidents, tués, blessés hospitalisés, blessés légers, tués pour 100 accidents), le taux de mortalité moyen, les accidents par mois (avec l'année précédente) et les personnes tuées par année. Les autres cartes l'indiquent. La construction vérifie que les communes d'un département, plus les accidents dont la commune est inconnue, égalent le total du département.

**Courbes mensuelles.** Quand une année précise est choisie, chaque courbe mensuelle ajoute automatiquement la même série pour l'année précédente (N-1) en pointillés, avec les totaux et l'évolution dans la légende et l'écart en % dans l'infobulle. La construction vérifie que la série N-1 égale le total de l'année précédente.

## Taux de mortalité (tués pour 100 000 habitants)

Deux indicateurs : `G08` (chiffre clé, pour la période et le territoire choisis) et `Q07` (courbe annuelle).

- **Formule** : tués ÷ habitants × 100 000, avec la population de la même année. Sur plusieurs années : total des tués ÷ total des habitants de chaque année (moyenne annuelle).
- **Table des habitants** : `donnees/officiel/population.csv` (`code;annee;habitants;estime`), produite par `python construction/preparer_population.py` (`pip install openpyxl`) à partir de l'[historique des populations communales de l'Insee](https://www.insee.fr/fr/statistiques/3698339) et de `population_complements.csv` (arrondissements de Lyon et Marseille, Mayotte, collectivités d'outre-mer ; source sur chaque ligne).
- **Estimations** (`estime = 1`) : à Mayotte, en Polynésie française, en Nouvelle-Calédonie et à Wallis-et-Futuna, les recensements sont espacés ; les années intermédiaires sont interpolées. Même méthode pour 2024 dans les arrondissements de Lyon et Marseille et les petites collectivités d'outre-mer.
- **Communes** : seulement le taux moyen de toutes les années. Sous 5 tués, la carte affiche un avertissement. Les tués d'une commune disparue par fusion vont à la commune actuelle (`communes_passage.csv`), dont la population Insee l'inclut. Paris, Lyon et Marseille comptent leurs arrondissements.
- **Ajouter une année d'accidents** (2026) : si la population de cette année n'est pas encore publiée, la dernière connue est reprise. Quand l'Insee la publie, mettre à jour les fichiers sources et `ANNEES` dans `preparer_population.py`.
- **Vérification** : métropole 2025, 48,9 tués par million d'habitants ; l'ONISR publie 49.

## Géographie fictive (phase 1)

`construction/referentiel.py` contient un référentiel **simplifié et approximatif**, utilisé seulement pour répartir des accidents fictifs : centres de départements, ~200 communes principales (populations et codes INSEE à revérifier) et ~40 numéros d'axes (A1, N7…) qui donnent leur numéro de voie aux accidents fictifs. Il ne sert à aucun dessin. En phase 2 : la liste officielle des communes (`donnees/officiel/communes.csv`, colonnes `code;nom;dep`) remplace les communes du référentiel et les vraies coordonnées GPS des fichiers de l'ONISR remplacent les coordonnées fictives.

## Limites connues

- **Données fictives (phase 1 seulement)** : le site en ligne affiche les données réelles de l'ONISR. Seuls les chiffres produits par `Regenerer-les-donnees.bat` ou `generer_fictif.py`, pour tester le rendu, sont inventés : ne jamais les citer comme réels, ni publier le site après cette commande, qui remplace les données réelles du dossier `site/data/`.
- La qualification des **blessés hospitalisés** n'est pas comparable avant et après 2019 (note de l'ONISR) : les cartes concernées l'indiquent.
- Les **nombres sont bruts**, sauf le taux de mortalité, rapporté aux habitants. Aucun indicateur ne tient compte du trafic.
- Les **petits effectifs** (moins de 5) sont signalés sur la carte.
- Le site décrit, il n'explique pas : aucune causalité ni responsabilité ne peut en être déduite.
- Sur téléphone, les graphiques sont lisibles mais petits ; la vue « Tableau » de chaque carte donne les valeurs.

## Contenu du dossier

```
construction/   dictionnaire.py, referentiel.py, generer_fictif.py, construire.py, vues.sql, catalogue.json
calculs/        une requête SQL par indicateur (42)
donnees/        fictif/ (généré, non versionné) et officiel/ (phase 2)
site/           index.html, css/, js/, data/ (JSON générés)
```

Sources : [description des bases ONISR](https://www.onisr.securite-routiere.gouv.fr/sites/default/files/2024-10/Description%20des%20bases%20de%20donn%C3%A9es%20annuelles.pdf) (23 octobre 2024, années 2005 à 2023) pour les colonnes et les codes ; [jeu de données sur data.gouv.fr](https://www.data.gouv.fr/datasets/bases-de-donnees-annuelles-des-accidents-corporels-de-la-circulation-routiere-annees-de-2005-a-2025) pour la phase 2.

## Mettre le site en ligne (GitHub Pages)
Seul le dossier `site/` est publié (environ 90 Mo, un fichier ne dépasse pas 2 Mo). Les fichiers bruts (accidents, `donnees/officiel/insee/`) ne sont pas versionnés : ils se retéléchargent, voir « Données réelles ».
1. Créer un dépôt **public** vide sur GitHub.
2. Dans ce dossier : `git add .`, `git commit -m "Premier envoi"`, `git remote add origin <adresse du dépôt>`, `git push -u origin main`.
3. Sur GitHub : Settings > Pages > Source : « GitHub Actions ». Le fichier `.github/workflows/pages.yml` publie ensuite `site/` à chaque envoi sur `main`.
4. Après une reconstruction des données (`Reconstruire-donnees-officielles.bat`), refaire `git add .`, `git commit`, `git push` : le site est mis à jour.

## Axe routier et point kilométrique

L'indicateur « Accidents le long d'un axe routier » (O11) dessine un axe comme une ligne graduée en kilomètres. La position
d'un accident est le numéro de point de repère (PR) plus la distance au PR en mètres (`pr` et `pr1` du fichier des lieux),
regroupée par tranche de 100 m (`PAS_AXE_M` dans `construction/construire.py`). Chaque trait vertical porte le nombre
d'accidents de la tranche ; sa couleur suit le nombre de tués : bleu (aucun), orange (un), rouge (deux ou plus).

- Pour la France et les régions : les 80 autoroutes les plus touchées. Pour un département : les 40 axes les plus touchés parmi les
  autoroutes, nationales et départementales (le PR redémarre à chaque département, d'où ce choix).
- Le kilomètre affiché est celui des repères du gestionnaire, pas toujours un kilométrage exact.
- Sous la ligne, une bande indique les communes traversées (la commune la plus fréquente de chaque tranche, nom du COG de l'INSEE).
- À l'écran, les tranches sont regroupées selon la longueur de l'axe (100 m, 200 m, 1 km…) pour rester lisibles ; la vue tableau garde les tranches de 100 m.
- Les accidents sans PR ne sont pas placés ; sans distance valable (environ 2 %), ils sont placés au PR.
- La construction vérifie que le total de chaque axe égale la somme de ses tranches.

## Pictogrammes

Chaque indicateur a un pictogramme de son thème (vélo, piéton, voiture, moto, trottinette, météo…), affiché dans
l'en-tête de la carte et sur les chiffres clés. Les dessins et l'association indicateur → pictogramme sont dans
`site/js/pictos.js`.
