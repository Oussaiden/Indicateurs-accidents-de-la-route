"""Prépare donnees/officiel/communes.csv (code;nom;dep) à partir du Code officiel géographique de l'INSEE.

Fichiers lus (dossier donnees/officiel/insee/, millésime 2026, Licence Ouverte) :
  v_commune_2026.csv          communes et arrondissements municipaux (Paris, Lyon, Marseille) au 01/01/2026
  v_commune_depuis_1943.csv   toutes les communes depuis 1943 : ajoute celles qui ont disparu depuis 2019
                              (fusions en communes nouvelles), dont les codes figurent dans les fichiers d'accidents
  v_commune_comer_2026.csv    communes des collectivités d'outre-mer (975, 977, 978, 986, 987, 988)
Usage : python construction/preparer_communes.py
"""
import csv
from pathlib import Path

DOSSIER = Path(__file__).resolve().parent.parent / "donnees" / "officiel"
INSEE = DOSSIER / "insee"


def lire(nom):
    with (INSEE / nom).open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def dep_de(code):
    return code[:3] if code[:2] in ("97", "98") else code[:2]


communes = {}
for r in lire("v_commune_2026.csv"):
    if r["TYPECOM"] in ("COM", "ARM"):
        communes[r["COM"]] = (r["LIBELLE"], r["DEP"])
actuelles = len(communes)
for r in lire("v_commune_depuis_1943.csv"):
    if r["TYPECOM"] in ("COM", "ARM") and r["COM"] not in communes and (not r["DATE_FIN"] or r["DATE_FIN"] >= "2019-01-01"):
        communes[r["COM"]] = (r["LIBELLE"], dep_de(r["COM"]))
anciennes = len(communes) - actuelles
for r in lire("v_commune_comer_2026.csv"):
    communes.setdefault(r["COM_COMER"], (r["LIBELLE"], r["COMER"]))

with (DOSSIER / "communes.csv").open("w", encoding="utf-8", newline="\n") as f:
    f.write("code;nom;dep\n")
    for code in sorted(communes):
        nom, dep = communes[code]
        f.write(f"{code};{nom};{dep}\n")
print(f"{len(communes)} communes écrites ({actuelles} actuelles, {anciennes} disparues depuis 2019, "
      f"{len(communes) - actuelles - anciennes} d'outre-mer) -> {DOSSIER / 'communes.csv'}")
