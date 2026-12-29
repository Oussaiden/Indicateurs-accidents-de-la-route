"""Prépare donnees/officiel/population.csv (code;annee;habitants;estime) : la population municipale de chaque commune
au 1er janvier de chaque année, pour calculer le taux de mortalité routière.

Fichiers lus :
  donnees/officiel/insee/base-pop-historiques-1876-2025.xlsx   Insee, « Historique des populations communales »
        https://www.insee.fr/fr/statistiques/3698339 (France hors Mayotte, communes au 01/01/2026)
  donnees/officiel/insee/v_mvt_commune_2026.csv                Insee, événements sur les communes (COG 2026)
        https://www.insee.fr/fr/information/8740222
  donnees/officiel/population_complements.csv                  ce que l'historique ne contient pas : arrondissements de
        Lyon et de Marseille, Mayotte et collectivités d'outre-mer (source indiquée sur chaque ligne)

Règles :
  - une année sans chiffre publié est interpolée entre les deux chiffres qui l'encadrent, sinon le plus proche est repris ;
    ces lignes portent estime = 1 ;
  - Paris (75056) est la somme de ses arrondissements ; les villes de Lyon (69123) et de Marseille (13055) gardent leur total.
Écrit aussi donnees/officiel/communes_passage.csv (ancien;actuel) : la commune actuelle des communes disparues depuis 2019.

Usage : pip install openpyxl ; python construction/preparer_population.py
"""
import csv
from pathlib import Path

import openpyxl

ANNEES = range(2019, 2026)
DOSSIER = Path(__file__).resolve().parent.parent / "donnees" / "officiel"
INSEE = DOSSIER / "insee"

# --- historique communal (la feuille déclare de mauvaises dimensions : on les ignore)
feuille = openpyxl.load_workbook(INSEE / "base-pop-historiques-1876-2025.xlsx", read_only=True).worksheets[0]
feuille.reset_dimensions()
connus, col = {}, None
for ligne in feuille.iter_rows(values_only=True):
    if col is None:
        if ligne and ligne[0] == "CODGEO":
            col = {a: ligne.index(f"PMUN{a}") for a in ANNEES}
    elif ligne and ligne[0]:
        connus[str(ligne[0])] = {a: ligne[i] for a, i in col.items() if ligne[i] is not None}

with (DOSSIER / "population_complements.csv").open(encoding="utf-8", newline="") as f:
    for r in csv.DictReader(f, delimiter=";"):
        connus.setdefault(r["code"], {})[int(r["annee"])] = int(r["habitants"])


def population(serie, annee):
    """(habitants, estimé) : valeur publiée, sinon interpolation linéaire, sinon valeur connue la plus proche."""
    if annee in serie:
        return round(serie[annee]), 0
    avant, apres = [a for a in serie if a < annee], [a for a in serie if a > annee]
    if avant and apres:
        a, b = max(avant), min(apres)
        return round(serie[a] + (serie[b] - serie[a]) * (annee - a) / (b - a)), 1
    return round(serie[max(avant) if avant else min(apres)]), 1


table = {code: {a: population(serie, a) for a in ANNEES} for code, serie in connus.items() if serie}
arr_paris = [c for c in table if c.startswith("751")]
assert len(arr_paris) == 20, "arrondissements de Paris"
table["75056"] = {a: (sum(table[c][a][0] for c in arr_paris), 0) for a in ANNEES}
for ville, prefixe, nombre in (("69123", "6938", 9), ("13055", "132", 16)):
    arr = [c for c in table if c.startswith(prefixe)]
    assert len(arr) == nombre, ville
    for a in ANNEES:
        ecart = abs(sum(table[c][a][0] for c in arr) - table[ville][a][0])
        # une année interpolée peut s'écarter un peu du total publié ; une année publiée doit tomber juste
        limite = 0.02 * table[ville][a][0] if any(table[c][a][1] for c in arr) else 0
        assert ecart <= limite, f"{ville} {a} : écart de {ecart} habitants entre la ville et ses arrondissements"

with (DOSSIER / "population.csv").open("w", encoding="utf-8", newline="\n") as f:
    f.write("code;annee;habitants;estime\n")
    for code in sorted(table):
        for a in ANNEES:
            f.write(f"{code};{a};{table[code][a][0]};{table[code][a][1]}\n")

# --- communes disparues (fusions, changements de code) : on suit les événements jusqu'à une commune actuelle
with (INSEE / "v_mvt_commune_2026.csv").open(encoding="utf-8-sig", newline="") as f:
    suite = {}
    for r in sorted(csv.DictReader(f), key=lambda r: r["DATE_EFF"]):
        if r["DATE_EFF"] >= "2019-01-01" and r["TYPECOM_AV"] == r["TYPECOM_AP"] == "COM" and r["COM_AV"] != r["COM_AP"]:
            suite[r["COM_AV"]] = r["COM_AP"]
passage = {}
for ancien in suite:
    if ancien in table:
        continue
    actuel, vus = ancien, set()
    while actuel not in table and actuel in suite and actuel not in vus:
        vus.add(actuel)
        actuel = suite[actuel]
    if actuel in table:
        passage[ancien] = actuel
with (DOSSIER / "communes_passage.csv").open("w", encoding="utf-8", newline="\n") as f:
    f.write("ancien;actuel\n")
    for ancien in sorted(passage):
        f.write(f"{ancien};{passage[ancien]}\n")

doublons = {"75056", "69123", "13055"}   # déjà comptées par leurs arrondissements
for a in ANNEES:
    print(a, sum(v[a][0] for c, v in table.items() if c not in doublons), "habitants (outre-mer compris),",
          sum(v[a][1] for v in table.values()), "commune(s) estimée(s)")
print(f"{len(table)} communes ou arrondissements, {len(passage)} communes disparues rattachées")
