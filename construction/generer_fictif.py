"""Génère des données FICTIVES d'accidents corporels, à la structure exacte des quatre fichiers
officiels (caractéristiques, lieux, véhicules, usagers).

- Déterministe : même graine, mêmes fichiers.
- Les formes (saisonnalité, heures de pointe, gravité plus forte hors agglomération et la nuit,
  creux de 2020...) sont inventées pour que les visuels aient une allure plausible.
  Elles n'ont AUCUNE valeur statistique.
- Aucun nom, aucune adresse, aucune plaque : uniquement des codes.

Usage :  python construction/generer_fictif.py [--graine 2024]
"""
import argparse
import csv
import math
import random
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from dictionnaire import COLONNES, DEPARTEMENTS, POIDS_REGIONS  # noqa: E402
from referentiel import AXES, CENTRES_DEP, COMMUNES, ETALEMENT, ETALEMENT_DEFAUT, VILLES  # noqa: E402

RACINE = Path(__file__).resolve().parent.parent
SORTIE = RACINE / "donnees" / "fictif"
ANNEES = list(range(2019, 2026))
# Nombre d'accidents par année (fictif : tendance légèrement à la baisse, creux en 2020).
N_ACCIDENTS = {2019: 12600, 2020: 9800, 2021: 11300, 2022: 12000, 2023: 11800, 2024: 11400, 2025: 11000}
# Facteur de mortalité par année (tendance légèrement à la baisse).
F_TUES = {2019: 1.00, 2020: 1.04, 2021: 0.97, 2022: 0.98, 2023: 0.94, 2024: 0.91, 2025: 0.88}
MOIS_SAISON = [0.90, 0.82, 0.88, 0.93, 1.00, 1.08, 1.13, 1.06, 1.09, 1.13, 1.00, 1.10]
MOIS_2020 = {3: 0.62, 4: 0.28, 5: 0.66, 6: 0.95, 11: 0.70, 12: 0.92}
JOUR_SEM = [0.95, 0.95, 0.97, 1.00, 1.12, 1.10, 0.90]  # lundi..dimanche
# Répartition géographique fictive : communes principales, axes routiers, centres de départements
# (voir construction/referentiel.py : tout y est approximatif).
COMMUNES_PAR_DEP = {}
for _code, _nom, _dep, _pop, _lat, _lon in COMMUNES:
    COMMUNES_PAR_DEP.setdefault(_dep, []).append((_code, _pop, _lat, _lon))
CODES_NOMMES = {c[0] for c in COMMUNES}
AXES_PAR_DEP = {}  # (département, catégorie de route) -> [(poids, numéro de voie, villes, rang de la ville)]
for _id, _catr, _voie, _poids, _villes in AXES:
    _pts = [VILLES[v] for v in _villes]
    for _k, (_la, _lo, _dp) in enumerate(_pts):
        AXES_PAR_DEP.setdefault((_dp, _catr), []).append((_poids, _voie, _pts, _k))


def autre_commune(rng, dep):
    """Code d'une commune sans nom dans le référentiel (jamais un code de commune nommée)."""
    while True:
        code = f"{dep}{rng.randint(1, 899):03d}" if len(dep) == 2 else f"{dep}{rng.randint(1, 40):02d}"
        if code not in CODES_NOMMES:
            return code


def point_sur_axe(rng, dep, catr):
    """Position fictive sur un axe routier qui traverse le département (à défaut : None)."""
    for essai in ((1, 2) if catr == 1 else (catr,)):  # une autoroute absente du département devient une nationale
        cand = AXES_PAR_DEP.get((dep, essai))
        if cand:
            _p, voie, pts, k = rng.choices(cand, [c[0] for c in cand])[0]
            j = rng.choice([x for x in (k - 1, k + 1) if 0 <= x < len(pts)])
            t = rng.random() * 0.5  # on reste dans la moitié du tronçon la plus proche de la ville
            lat = pts[k][0] + (pts[j][0] - pts[k][0]) * t + rng.uniform(-0.012, 0.012)
            lon = pts[k][1] + (pts[j][1] - pts[k][1]) * t + rng.uniform(-0.015, 0.015)
            return essai, voie, lat, lon
    return None


def piocher(rng, poids):
    return rng.choices(list(poids), list(poids.values()))[0]


def construire_poids_departements(rng):
    """Poids de chaque département = poids de sa région réparti avec une variation fixe."""
    par_region = {}
    for code, _nom, reg in DEPARTEMENTS:
        par_region.setdefault(reg, []).append(code)
    poids = {}
    pop_nommee = {}
    for _c, _n, _d, _pop, _la, _lo in COMMUNES:
        pop_nommee[_d] = pop_nommee.get(_d, 0) + _pop
    for reg, codes in par_region.items():
        # un département pèse davantage s'il compte de grandes communes (ordre de grandeur, pas une statistique)
        bruts = [(0.45 + rng.random() * 1.1) * (0.6 + pop_nommee.get(c, 0) / 250000) for c in codes]
        s = sum(bruts)
        for c, b in zip(codes, bruts):
            poids[c] = POIDS_REGIONS[reg] * b / s
    return poids


def poids_heures(jsem):
    """24 poids horaires selon le jour de la semaine (0 = lundi)."""
    base = [0.30, 0.20, 0.18, 0.16, 0.22, 0.45, 1.00, 2.10, 2.60, 1.60, 1.25, 1.45, 1.70, 1.55,
            1.45, 1.65, 2.10, 2.90, 3.10, 2.30, 1.40, 0.95, 0.65, 0.45]
    w = list(base)
    if jsem >= 5:  # week-end : moins de pointes, plus de tard le soir
        for h in range(24):
            w[h] = 0.55 * base[h] + (0.9 if h in (11, 12, 13, 14, 15, 16, 17, 18) else 0)
    if jsem in (4, 5):  # vendredi et samedi soir
        for h in (22, 23):
            w[h] += 1.3
    if jsem in (5, 6):
        for h in (0, 1, 2, 3):
            w[h] += 1.0
    return w


def lumiere(mois, heure, agg, rng):
    s = (1 - math.cos(2 * math.pi * (mois - 6.5) / 12)) / 2  # 0 = plein été, 1 = plein hiver
    lever, coucher = 5.8 + 2.7 * s, 21.7 - 4.7 * s
    h = heure + 0.5
    if lever - 0.5 <= h < lever + 0.5 or coucher - 0.3 <= h < coucher + 0.7:
        return 2
    if lever + 0.5 <= h < coucher - 0.3:
        return 1
    if agg == 2:
        return 5 if rng.random() < 0.95 else 4
    return 3 if rng.random() < 0.90 else 5


VEH_AGGLO = {7: 0.44, 1: 0.065, 80: 0.035, 50: 0.055, 10: 0.065, 14: 0.012, 13: 0.012, 37: 0.017,
             30: 0.02, 32: 0.04, 31: 0.012, 33: 0.045, 34: 0.03, 2: 0.012, 60: 0.012, 99: 0.012,
             21: 0.004, 40: 0.008, 3: 0.003, 35: 0.003, 36: 0.003, 20: 0.004, 0: 0.003, 15: 0.002,
             38: 0.002, 41: 0.001, 42: 0.001, 43: 0.003}
VEH_HORS = {7: 0.60, 1: 0.022, 80: 0.012, 10: 0.075, 14: 0.035, 13: 0.012, 15: 0.018, 17: 0.01,
            33: 0.075, 34: 0.012, 32: 0.01, 31: 0.012, 30: 0.004, 2: 0.006, 21: 0.012, 38: 0.006,
            37: 0.005, 99: 0.012, 50: 0.003, 20: 0.006, 36: 0.004, 35: 0.001, 3: 0.003, 43: 0.003,
            16: 0.002, 0: 0.003}
VEH_AUTOROUTE = {7: 0.66, 10: 0.10, 14: 0.08, 15: 0.06, 17: 0.03, 13: 0.015, 33: 0.02, 38: 0.01,
                 37: 0.004, 99: 0.01, 0: 0.003, 34: 0.008}
DEUX_ROUES_MOTEUR = {30, 31, 32, 33, 34, 35, 36, 41, 42, 43, 2}
VULNERABLES = {1, 80, 50, 60} | DEUX_ROUES_MOTEUR
POIDS_LOURDS = {13, 14, 15, 16, 17, 37, 38}


def multiplicateur_gravite(catv, agg, nuit, vma, piéton):
    m = 1.0
    if agg == 1:
        m *= 2.3
    if nuit:
        m *= 1.6
    if vma >= 90:
        m *= 1.6
    if piéton:
        m *= 3.2 if agg == 2 else 2.2
    elif catv in DEUX_ROUES_MOTEUR:
        m *= 3.6
    elif catv in (1, 80, 60):
        m *= 2.0
    elif catv == 50:
        m *= 2.4
    elif catv in POIDS_LOURDS:
        m *= 0.55
    return m


def gravite(rng, m, vulnerable, facteur_annee):
    t = 0.0092 * m * facteur_annee
    h = 0.095 * m ** 0.6
    ind = 0.30 * (0.18 if vulnerable else 1.0)
    leg = 0.50
    return piocher(rng, {1: ind, 2: t, 3: h, 4: leg})


def age(rng, role):
    """Âge tiré d'un mélange par rôle."""
    if role == "pieton":
        tranche = piocher(rng, {(0, 14): 0.15, (15, 24): 0.13, (25, 44): 0.22, (45, 64): 0.20, (65, 90): 0.30})
    elif role == "2rm":
        tranche = piocher(rng, {(14, 17): 0.07, (18, 24): 0.25, (25, 44): 0.38, (45, 64): 0.26, (65, 80): 0.04})
    elif role == "velo":
        tranche = piocher(rng, {(8, 17): 0.14, (18, 24): 0.12, (25, 44): 0.32, (45, 64): 0.28, (65, 85): 0.14})
    elif role == "passager":
        tranche = piocher(rng, {(0, 14): 0.24, (15, 24): 0.22, (25, 44): 0.20, (45, 64): 0.16, (65, 90): 0.18})
    else:
        tranche = piocher(rng, {(18, 24): 0.19, (25, 44): 0.38, (45, 64): 0.29, (65, 92): 0.14})
    return rng.randint(*tranche)


def equipement(rng, catv, catu):
    """secu1, secu2, secu3."""
    if catu == 3:
        return piocher(rng, {-1: 0.7, 0: 0.27, 4: 0.03}), -1, -1
    if catv in DEUX_ROUES_MOTEUR:
        s1 = piocher(rng, {2: 0.86, 0: 0.04, -1: 0.06, 8: 0.01, 9: 0.03})
        s2 = piocher(rng, {-1: 0.40, 6: 0.46, 0: 0.06, 5: 0.02, 7: 0.06})
        return s1, s2, -1
    if catv in (1, 80, 60, 50):
        return piocher(rng, {2: 0.30, 0: 0.38, 4: 0.04, -1: 0.26, 9: 0.02}), -1, -1
    return piocher(rng, {1: 0.87, 0: 0.03, -1: 0.07, 3: 0.015, 8: 0.015}), -1, -1


def generer(graine):
    rng = random.Random(graine)
    SORTIE.mkdir(parents=True, exist_ok=True)
    poids_dep = construire_poids_departements(rng)
    codes_dep = [c for c, _n, _r in DEPARTEMENTS]
    reg_de_dep = {c: r for c, _n, r in DEPARTEMENTS}
    w_dep = [poids_dep[c] for c in codes_dep]
    n_vehicule = 100_000_000
    n_usager = 200_000_000
    bilan = []

    for an in ANNEES:
        n = N_ACCIDENTS[an]
        jours_mois = [31, 29 if an % 4 == 0 else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
        w_mois = [MOIS_SAISON[m] * (MOIS_2020.get(m + 1, 1.0) if an == 2020 else 1.0) for m in range(12)]
        w_heures = [poids_heures(j) for j in range(7)]
        lignes = {k: [] for k in COLONNES}
        compte = {"acc": 0, "tues": 0, "hosp": 0, "leg": 0, "ind": 0}

        for i in range(1, n + 1):
            num_acc = f"{an}{i:08d}"
            mois = rng.choices(range(1, 13), w_mois)[0]
            while True:  # jour tiré selon le jour de la semaine
                jour = rng.randint(1, jours_mois[mois - 1])
                jsem = date(an, mois, jour).weekday()
                if rng.random() < JOUR_SEM[jsem] / 1.12:
                    break
            heure = rng.choices(range(24), w_heures[jsem])[0]
            minute = rng.randint(0, 59)
            dep = rng.choices(codes_dep, w_dep)[0]
            region = reg_de_dep[dep]
            hors = rng.random() < 0.40
            agg = 1 if hors else 2
            lum = lumiere(mois, heure, agg, rng)
            nuit = lum in (3, 4, 5)

            hiver = mois in (11, 12, 1, 2)
            atm = piocher(rng, {1: 0.72, 2: 0.10 * (1.4 if hiver else 1), 3: 0.03, 4: 0.007 * (4 if hiver else 0.2),
                                5: 0.008 * (3 if hiver else 1), 6: 0.004, 7: 0.02, 8: 0.09, 9: 0.01, -1: 0.01})
            if atm in (2, 3):
                surf = piocher(rng, {2: 0.85, 3: 0.08, 1: 0.05, 9: 0.02})
            elif atm == 4:
                surf = piocher(rng, {5: 0.7, 7: 0.2, 2: 0.1})
            elif hiver and atm in (1, 8):
                surf = piocher(rng, {1: 0.80, 2: 0.15, 7: 0.03, -1: 0.02})
            else:
                surf = piocher(rng, {1: 0.93, 2: 0.04, 9: 0.01, 8: 0.005, 6: 0.005, -1: 0.01})

            # Piéton impliqué ? Fréquent en agglomération.
            pieton = rng.random() < (0.17 if agg == 2 else 0.025)
            if pieton:
                col = piocher(rng, {6: 0.72, 7: 0.28})
                n_veh = 1
            else:
                col = piocher(rng, {1: 0.11, 2: 0.16, 3: 0.27, 4: 0.06, 5: 0.07, 6: 0.09, 7: 0.22, -1: 0.02})
                n_veh = {1: 2, 2: 2, 3: 2, 4: rng.choice([3, 3, 4]), 5: rng.choice([3, 3, 4, 5]),
                         6: rng.choice([1, 2, 2, 3]), 7: 1, -1: rng.choice([1, 2])}[col]
            inter = piocher(rng, ({1: 0.55, 2: 0.10, 3: 0.12, 4: 0.02, 5: 0.02, 6: 0.08, 7: 0.03, 9: 0.08}
                                  if agg == 2 else
                                  {1: 0.78, 2: 0.05, 3: 0.07, 4: 0.02, 5: 0.01, 6: 0.05, 8: 0.005, 9: 0.015}))

            catr = piocher(rng, ({4: 0.60, 3: 0.18, 7: 0.10, 2: 0.02, 1: 0.02, 6: 0.04, 5: 0.01, 9: 0.03}
                                 if agg == 2 else
                                 {3: 0.60, 1: 0.13, 2: 0.08, 4: 0.15, 9: 0.04}))
            voie = rng.randint(1, 999) if catr == 3 else ""
            geo = None
            if catr in (1, 2):
                geo = point_sur_axe(rng, dep, catr)
                if geo is None:
                    catr, voie = 3, rng.randint(1, 999)
                else:
                    catr, voie, lat_f, lon_f = geo
                    com = autre_commune(rng, dep)
            if geo is None:
                nommees = COMMUNES_PAR_DEP.get(dep)
                p_nom = 1.0 if dep == "75" else (0.8 if len(dep) == 3 else (0.62 if agg == 2 else 0.18))
                if nommees and rng.random() < p_nom:
                    c = rng.choices(nommees, [x[1] for x in nommees])[0]
                    amp = (0.02, 0.025) if agg == 2 else (0.06, 0.08)
                    com, lat_f, lon_f = c[0], c[2] + rng.uniform(-amp[0], amp[0]), c[3] + rng.uniform(-amp[1], amp[1])
                else:
                    com = autre_commune(rng, dep)
                    la, lo = CENTRES_DEP[dep]
                    ea, eo = ETALEMENT.get(dep, ETALEMENT_DEFAUT)
                    lat_f, lon_f = la + rng.uniform(-ea, ea), lo + rng.uniform(-eo, eo)
            if rng.random() < 0.06:
                lat = lon = ""
            else:
                lat, lon = f"{lat_f:.7f}".replace(".", ","), f"{lon_f:.7f}".replace(".", ",")

            if catr == 1:
                vma = piocher(rng, {130: 0.55, 110: 0.20, 90: 0.10, 80: 0.10, 70: 0.05})
            elif agg == 2:
                vma = piocher(rng, {50: 0.68, 30: 0.15, 70: 0.05, 80: 0.03, 90: 0.02, 20: 0.02, 40: 0.03, 60: 0.02})
            else:
                vma = piocher(rng, {80: 0.46, 90: 0.24, 70: 0.04, 110: 0.07, 130: 0.04, 50: 0.07, 30: 0.03, 60: 0.03, 40: 0.02})

            # Coordonnées fictives (parfois absentes) : sur un axe pour les autoroutes et nationales,
            # autour d'une commune ou du centre du département sinon.
            lignes["caracteristiques"].append(
                [num_acc, jour, mois, an, f"{heure:02d}:{minute:02d}", lum, dep, com, agg, inter, atm, col, "", lat, lon])

            lignes["lieux"].append([
                num_acc, catr, voie, "", "",
                piocher(rng, {2: 0.72, 1: 0.14, 3: 0.10, 4: 0.01, -1: 0.03}),
                rng.choice([2, 2, 2, 3, 4]) if catr == 1 else rng.choice([2, 2, 2, 2, 1, 3]),
                piocher(rng, {0: 0.80, -1: 0.04, 1: 0.05, 2: 0.08, 3: 0.03}),
                piocher(rng, {1: 0.72, 2: 0.16, 3: 0.04, 4: 0.04, -1: 0.04}),
                -1, -1,
                piocher(rng, {1: 0.74, 2: 0.10, 3: 0.10, 4: 0.03, -1: 0.03}),
                "", "",
                surf,
                piocher(rng, {0: 0.82, 5: 0.07, 2: 0.03, 3: 0.015, 1: 0.01, 6: 0.01, 8: 0.01, 9: 0.02, -1: 0.015}),
                piocher(rng, {1: 0.80, 3: 0.04, 4: 0.03, 5: 0.02, 0: 0.03, 8: 0.02, -1: 0.06}),
                vma])

            # ---- véhicules et usagers
            vehicules = []
            for k in range(n_veh):
                if catr == 1:
                    catv = piocher(rng, VEH_AUTOROUTE)
                else:
                    catv = piocher(rng, VEH_AGGLO if agg == 2 else VEH_HORS)
                vehicules.append(catv)
            usagers_acc = []
            for k, catv in enumerate(vehicules):
                n_vehicule += 1
                id_veh = str(n_vehicule)
                num_veh = f"{chr(65 + k)}01"
                if col == 7 and not pieton:
                    obs = piocher(rng, {2: 0.20, 3: 0.14, 4: 0.05, 5: 0.03, 6: 0.04, 8: 0.05, 9: 0.03, 12: 0.04,
                                        13: 0.12, 16: 0.18, 14: 0.03, 1: 0.03, 7: 0.02, 15: 0.02, 10: 0.01, -1: 0.01})
                else:
                    obs = piocher(rng, {0: 0.93, 1: 0.02, 9: 0.01, 12: 0.015, 14: 0.01, -1: 0.015})
                if pieton and k == 0:
                    obsm = 1
                elif col in (1, 2, 3, 4, 5):
                    obsm = piocher(rng, {2: 0.9, 0: 0.05, 5: 0.03, 6: 0.01, -1: 0.01})
                else:
                    obsm = piocher(rng, {0: 0.9, 5: 0.03, 6: 0.04, 2: 0.02, -1: 0.01})
                choc = piocher(rng, {1: 0.34, 2: 0.10, 3: 0.11, 4: 0.12, 7: 0.09, 8: 0.09, 5: 0.03, 6: 0.03,
                                     9: 0.04 if col == 7 else 0.005, 0: 0.02, -1: 0.02})
                manv = piocher(rng, {1: 0.22, 2: 0.10, 23: 0.03, 15: 0.07, 16: 0.04, 9: 0.04, 11: 0.04, 12: 0.03,
                                     17: 0.03, 18: 0.02, 19: 0.03, 20: 0.03, 21: 0.04, 3: 0.02, 4: 0.015, 5: 0.015,
                                     24: 0.025, 25: 0.005, 26: 0.05, 0: 0.07, -1: 0.04, 13: 0.02, 14: 0.02, 10: 0.01})
                if catv in (1, 60):
                    motor = 5
                elif catv in (80, 50):
                    motor = 3
                else:
                    motor = piocher(rng, {1: 0.86, 2: 0.05, 3: 0.04, 0: 0.01, -1: 0.04})
                occutc = rng.randint(1, 40) if catv in (37, 38, 40) else ""
                lignes["vehicules"].append([num_acc, id_veh, num_veh, piocher(rng, {1: 0.36, 2: 0.36, 0: 0.06, 3: 0.12, -1: 0.10}),
                                            catv, obs, obsm, choc, manv, motor, occutc])

                # Conducteur
                role = "pieton"
                if catv in (1, 80, 60, 50):
                    role = "velo"
                elif catv in DEUX_ROUES_MOTEUR:
                    role = "2rm"
                else:
                    role = "conducteur"
                occupants = [(1, 1, role)]  # (catu, place, rôle)
                if catv in (7, 3, 10):
                    extra = piocher(rng, {0: 0.62, 1: 0.26, 2: 0.08, 3: 0.04})
                    occupants += [(2, 2 + j, "passager") for j in range(extra)]
                elif catv in DEUX_ROUES_MOTEUR and rng.random() < 0.08:
                    occupants.append((2, 2, "passager"))
                elif catv in (37, 38):
                    occupants += [(2, 2 + j, "passager") for j in range(rng.randint(0, 4))]
                if pieton and k == 0:
                    occupants.append((3, 10, "pieton"))
                nuit_bool = nuit
                for catu, place, r in occupants:
                    n_usager += 1
                    vulnerable = catv in VULNERABLES or catu == 3
                    m = multiplicateur_gravite(catv, agg, nuit_bool, vma, catu == 3)
                    grav = gravite(rng, m, vulnerable, F_TUES[an])
                    if catu == 3:
                        sexe = rng.choice([1, 2])
                    elif r == "passager":
                        sexe = piocher(rng, {1: 0.46, 2: 0.54})
                    else:
                        sexe = piocher(rng, {1: 0.88 if r == "2rm" else 0.70, 2: 0.12 if r == "2rm" else 0.30})
                    an_nais = an - age(rng, r)
                    # Usagers en fuite (depuis 2021) : sexe et âge inconnus
                    if an >= 2021 and catu == 1 and rng.random() < 0.007:
                        sexe, an_nais = -1, ""
                    elif rng.random() < 0.004:
                        an_nais = ""
                    s1, s2, s3 = equipement(rng, catv, catu)
                    if catu == 3:
                        locp = piocher(rng, {3: 0.14, 4: 0.12, 1: 0.07, 2: 0.14, 5: 0.15, 6: 0.04, 9: 0.05, -1: 0.08, 0: 0.0})
                        actp = piocher(rng, {3: 0.42, 1: 0.10, 2: 0.10, 4: 0.06, 5: 0.03, 9: 0.12, "A": 0.01, "B": 0.02, 0: 0.05, -1: 0.04})
                        etatp = piocher(rng, {1: 0.80, 2: 0.10, 3: 0.04, -1: 0.06})
                    else:
                        locp, actp, etatp = 0, 0, -1
                    lignes["usagers"].append([
                        num_acc, str(n_usager), id_veh, num_veh, place, catu, grav, sexe, an_nais,
                        piocher(rng, {-1: 0.05, 0: 0.05, 1: 0.27, 2: 0.02, 3: 0.15, 4: 0.12, 5: 0.28, 9: 0.06}),
                        s1, s2, s3, locp, actp, etatp])
                    usagers_acc.append(lignes["usagers"][-1])

            # Un accident corporel a au moins une victime : on corrige si tous sont indemnes.
            if all(u[6] == 1 for u in usagers_acc):
                rng.choice(usagers_acc)[6] = 4
            for u in usagers_acc:
                compte[{1: "ind", 2: "tues", 3: "hosp", 4: "leg"}[u[6]]] += 1
            compte["acc"] += 1

        for nom, cols in COLONNES.items():
            chemin = SORTIE / f"{nom}-{an}.csv"
            with open(chemin, "w", encoding="utf-8", newline="") as f:
                w = csv.writer(f, delimiter=";", lineterminator="\n")
                w.writerow(cols)
                w.writerows(lignes[nom])
        bilan.append((an, compte))

    print("Données FICTIVES générées dans", SORTIE)
    print(f"{'an':>5} {'accidents':>10} {'tués':>7} {'hosp.':>7} {'légers':>7} {'indemnes':>9} {'tués/100 acc.':>14}")
    for an, c in bilan:
        print(f"{an:>5} {c['acc']:>10} {c['tues']:>7} {c['hosp']:>7} {c['leg']:>7} {c['ind']:>9} {100 * c['tues'] / c['acc']:>14.1f}")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--graine", type=int, default=2024)
    generer(p.parse_args().graine)
