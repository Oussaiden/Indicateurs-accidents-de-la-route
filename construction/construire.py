"""Construit les JSON du site à partir des quatre tables (fictives en phase 1, officielles en phase 2).

Chaîne : fichiers CSV -> DuckDB -> une requête SQL par indicateur (dossier calculs/) -> JSON agrégés
dans site/data/. Le site ne calcule rien : il affiche ce fichier.

Usage :
    python construction/construire.py                  # phase 1 : données fictives
    python construction/construire.py --source officiel  # phase 2 : donnees/officiel/*.csv + SOURCE.json

Le script échoue (code 1) si un contrôle de cohérence est en défaut.
"""
import argparse
import datetime
import json
import sys
import time
from pathlib import Path

import duckdb

sys.path.insert(0, str(Path(__file__).parent))
from dictionnaire import CODES_ND, CODES_PAR_COLONNE, DEPARTEMENTS, DICO, REGIONS  # noqa: E402
from referentiel import COMMUNES  # noqa: E402

RACINE = Path(__file__).resolve().parent.parent
CALCULS = RACINE / "calculs"
SITE_DATA = RACINE / "site" / "data"
PETIT_EFFECTIF = 5
MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]
JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"]


# ------------------------------------------------------------------ chargement
def charger(con, dossier):
    # Dictionnaire des codes (une seule table pour toutes les variables).
    lignes = []
    for col, codes in DICO.items():
        for ordre, (code, libelle) in enumerate(codes.items()):
            nd = code == -1 or code in CODES_ND.get(col, ())
            lignes.append((col, str(code), libelle, nd, ordre))
    for ordre, nom in enumerate(MOIS):
        lignes.append(("mois", str(ordre + 1), nom, False, ordre))
    for ordre, nom in enumerate(JOURS):
        lignes.append(("jsem", str(ordre + 1), nom, False, ordre))
    for ordre, (code, nom) in enumerate(sorted(REGIONS.items(), key=lambda x: x[1])):
        lignes.append(("region", code, nom, False, ordre))
    con.execute("create or replace table dico (col varchar, code varchar, libelle varchar, est_nd boolean, ordre integer)")
    con.executemany("insert into dico values (?, ?, ?, ?, ?)", lignes)
    con.execute("create or replace table dep_region (dep varchar, nom varchar, region varchar)")
    con.executemany("insert into dep_region values (?, ?, ?)", DEPARTEMENTS)
    # Communes : liste officielle (donnees/officiel/communes.csv : code;nom;dep) si elle existe, sinon référentiel simplifié.
    fic = dossier / "communes.csv"
    if fic.exists():
        con.execute(f"create or replace table communes as select code, nom, dep from read_csv('{fic.as_posix()}', delim = ';', header = true, all_varchar = true)")
    else:
        con.execute("create or replace table communes (code varchar, nom varchar, dep varchar)")
        con.executemany("insert into communes values (?, ?, ?)", [(x[0], x[1], x[2]) for x in COMMUNES])
    # Population : préparée par preparer_population.py (données officielles, utilisées aussi avec les accidents fictifs).
    officiel = RACINE / "donnees" / "officiel"
    con.execute(f"create or replace table population as select * from read_csv('{(officiel / 'population.csv').as_posix()}', delim = ';', header = true, "
                "columns = {'code': 'varchar', 'annee': 'integer', 'habitants': 'integer', 'estime': 'integer'})")
    con.execute(f"create or replace table passage as select * from read_csv('{(officiel / 'communes_passage.csv').as_posix()}', delim = ';', header = true, all_varchar = true)")
    # La clé de l'accident s'appelle « Accident_Id » dans le fichier 2022 et « Num_Acc » dans les autres années.
    entetes = {x.strip('"') for f in dossier.glob("caracteristiques-*.csv")
               for x in f.open(encoding="utf-8-sig").readline().strip().split(";")}
    cle = "coalesce(Num_Acc, Accident_Id)" if {"Num_Acc", "Accident_Id"} <= entetes else ("Accident_Id" if "Accident_Id" in entetes else "Num_Acc")
    sql = ((Path(__file__).parent / "vues.sql").read_text(encoding="utf-8")
           .replace("{{dossier}}", dossier.as_posix()).replace("{{cle_accident}}", cle))
    for instruction in [s for s in sql.split(";\n") if s.strip()]:
        con.execute(instruction)


# ------------------------------------------------------------------ contrôles sur les tables
def controles_tables(con):
    """Retourne la liste des (nom, ok, détail)."""
    res = []

    def un(sql):
        return con.execute(sql).fetchone()[0]

    def test(nom, n, detail=""):
        res.append((nom, n == 0, f"{n} {detail}".strip()))

    test("Usagers dont l'accident est inconnu", un("select count(*) from usagers u where not exists (select 1 from caract c where c.num_acc = u.num_acc)"), "usager(s)")
    test("Véhicules dont l'accident est inconnu", un("select count(*) from vehicules v where not exists (select 1 from caract c where c.num_acc = v.num_acc)"), "véhicule(s)")
    test("Lieux dont l'accident est inconnu", un("select count(*) from lieux l where not exists (select 1 from caract c where c.num_acc = l.num_acc)"), "ligne(s)")
    test("Accidents sans lieu", un("select count(*) from caract c where not exists (select 1 from lieux l where l.num_acc = c.num_acc)"), "accident(s)")
    test("Usagers rattachés à un véhicule inexistant", un("select count(*) from usagers u where not exists (select 1 from vehicules v where v.num_acc = u.num_acc and v.id_vehicule = u.id_vehicule)"), "usager(s)")
    test("Accidents sans usager", un("select count(*) from acc where nb_usagers = 0"), "accident(s)")
    test("Accidents sans victime (un accident corporel a au moins une victime)", un("select count(*) from acc where nb_usagers > 0 and nb_indemnes = nb_usagers"), "accident(s)")
    test("Accidents de la table de travail ≠ accidents du fichier des caractéristiques",
         abs(un("select count(*) from acc") - un("select count(*) from caract")), "accident(s) d'écart")
    test("Identifiants d'accident en double", un("select count(*) from (select num_acc from caract group by num_acc having count(*) > 1)"), "identifiant(s)")
    test("Dates invalides", un("select count(*) from acc where jsem is null"), "accident(s)")
    test("Années et départements sans population", un("select count(*) from (select distinct an, dep from acc) a where not exists (select 1 from pop p where p.an = a.an and p.dep = a.dep and p.habitants > 0)"), "cas")
    test("Communes de la population absentes de la liste des communes", un("select count(*) from (select code from population except select code from communes)"), "commune(s)")
    test("Départements inconnus du référentiel", un("select count(*) from acc where region is null"), "accident(s)")
    test("Heures hors de 0-23", un("select count(*) from acc where heure is null or heure not between 0 and 23"), "accident(s)")
    # Codes hors dictionnaire (cellules vides ou « . » : non renseigné, acceptées ; 0 accepté s'il n'est pas un code).
    tables = {"caracteristiques": "caract", "lieux": "lieux", "vehicules": "vehicules", "usagers": "usagers"}
    for fichier, colonnes in CODES_PAR_COLONNE.items():
        for col, cle in colonnes.items():
            nom_col = "inter" if col == "int" else col
            n = un(f"""select count(*) from (select distinct cast({nom_col} as varchar) as v from {tables[fichier]}
                       where {nom_col} is not null and cast({nom_col} as varchar) not in ('', '.')) t
                       where v not in (select code from dico where col = '{cle}')
                       and not (v = '0' and not exists (select 1 from dico where col = '{cle}' and code = '0'))""")
            test(f"Codes hors dictionnaire : {fichier}.{col}", n, "valeur(s)")
    # Cohérence interne : tués par mois = tués par année.
    ecart = un("""select count(*) from (
        select a.an, a.tues_an, m.tues_mois from
          (select an, sum(nb_tues) as tues_an from acc group by an) a
          join (select an, count(*) as tues_mois from usg where grav = 2 group by an) m on m.an = a.an
        where a.tues_an <> m.tues_mois)""")
    test("Tués par mois (via usagers) ≠ tués par année (via accidents)", ecart, "année(s)")
    ecart = un("""select count(*) from (select an, mois, sum(nb_tues) as a_ from acc group by an, mois) x
        full join (select an, mois, count(*) as b_ from usg where grav = 2 group by an, mois) y using (an, mois)
        where coalesce(a_, 0) <> coalesce(b_, 0)""")
    test("Tués par mois : accidents ≠ usagers", ecart, "mois")
    return res


# ------------------------------------------------------------------ calcul d'un indicateur
def periodes(annees):
    return [str(a) for a in annees] + ["tout"]


def filtre(an_min, an_max, territoire):
    """Territoire : « FR », un code de région (ex. « 84 ») ou un département préfixé par « d » (ex. « d75 »)."""
    f = f"an between {an_min} and {an_max}"
    if territoire.startswith("d"):
        f += f" and dep = '{territoire[1:]}'"
    elif territoire != "FR":
        f += f" and region = '{territoire}'"
    return f


def executer(con, sql, an_min, an_max, region):
    txt = (sql.replace("{{filtre}}", filtre(an_min, an_max, region))
              .replace("{{limite_communes}}", "1000" if region.startswith("d") else "80")
              .replace("{{pas_m}}", str(PAS_AXE_M))
              .replace("{{catr_axes}}", "1, 2, 3" if region.startswith("d") else "1")
              .replace("{{limite_axes}}", "40" if region.startswith("d") else "80")
              .replace("{{an_min}}", str(an_min)).replace("{{an_max}}", str(an_max)))
    cur = con.execute(txt)
    cols = [d[0] for d in cur.description]
    return cols, cur.fetchall()


def nb(x):
    if x is None:
        return None
    if isinstance(x, float):
        return int(x) if x == int(x) else round(x, 1)
    return int(x) if isinstance(x, (int,)) else x


def former(visuel, cols, rows):
    """Met les lignes SQL en forme selon le type de visuel. Aucun calcul métier ici."""
    i = {c: k for k, c in enumerate(cols)}
    if visuel in ("chiffre", "jauge"):
        v = rows[0][i["valeur"]] if rows else None
        out = {"v": nb(v) if v is not None else 0}
        if "effectif" in i and rows[0][i["effectif"]] < PETIT_EFFECTIF:
            out["faible"] = nb(rows[0][i["effectif"]])   # taux calculé sur très peu de cas : le site le signale
        return out
    if visuel == "courbe":
        labels, series = [], {}
        for r in rows:
            x = r[i["x"]]
            if x not in labels:
                labels.append(x)
            nom = r[i["serie"]] if "serie" in i else "Valeur"
            series.setdefault(nom, {})[x] = nb(r[i["y"]]) or 0
        return {"labels": labels, "series": [{"nom": n, "v": [s.get(x, 0) for x in labels]} for n, s in series.items()]}
    if visuel in ("barres", "colonnes", "pareto", "entonnoir"):
        cat, val, nd_n = [], [], 0
        for r in rows:
            v = nb(r[i["valeur"]]) or 0
            if "nd" in i and r[i["nd"]]:
                nd_n += v
            else:
                cat.append(r[i["cat"]])
                val.append(v)
        total = sum(val) + nd_n
        out = {"cat": cat, "v": val, "total": total}
        if visuel in ("barres", "colonnes", "pareto"):
            out["part"] = [round(100 * v / total, 1) if total else 0 for v in val]
            out["petits"] = sum(1 for v in val if 0 < v < PETIT_EFFECTIF)
        if visuel == "entonnoir":
            out["part"] = [round(100 * v / val[0], 1) if val and val[0] else 0 for v in val]
        if visuel == "pareto":
            cum, s, sommes = [], 0, sum(val)
            for v in val:
                s += v
                cum.append(round(100 * s / sommes, 1) if sommes else 0)
            out["cumul"] = cum
        if nd_n or "nd" in i:
            out["nd"] = {"n": nd_n, "part": round(100 * nd_n / total, 1) if total else 0}
        return out
    if visuel == "empile":
        cats, series = [], {}
        for r in rows:
            c, s = r[i["cat"]], r[i["serie"]]
            if c not in cats:
                cats.append(c)
            series.setdefault(s, {})[c] = nb(r[i["valeur"]]) or 0
        petits = sum(1 for s in series.values() for v in s.values() if 0 < v < PETIT_EFFECTIF)
        totaux = [sum(s.get(c, 0) for s in series.values()) for c in cats]
        return {"cat": cats, "totaux": totaux, "petits": petits,
                "series": [{"nom": n, "v": [s.get(c, 0) for c in cats],
                            "p": [round(100 * s.get(c, 0) / t, 1) if t else 0 for c, t in zip(cats, totaux)]}
                           for n, s in series.items()]}
    if visuel == "chaleur":
        lignes, colonnes, m = [], [], {}
        for r in rows:
            l, c = r[i["ligne"]], r[i["col"]]
            if l not in lignes:
                lignes.append(l)
            if c not in colonnes:
                colonnes.append(c)
            m[(l, c)] = nb(r[i["valeur"]]) or 0
        grille = [[m.get((l, c), 0) for c in colonnes] for l in lignes]
        return {"lignes": lignes, "colonnes": colonnes, "v": grille, "max": max((max(r) for r in grille), default=0)}
    if visuel == "axe":
        axes, noms = {}, {}
        for r in rows:
            a = axes.setdefault(r[i["axe"]], {"nom": r[i["axe"]], "n": 0, "tues": 0, "pk": []})
            a["pk"].append([nb(r[i["pos"]]), nb(r[i["n"]]), nb(r[i["t"]]), noms.setdefault(r[i["commune"]] or "", len(noms))])
            a["n"] += nb(r[i["n"]])
            a["tues"] += nb(r[i["t"]])
        liste = sorted(axes.values(), key=lambda a: (-a["n"], a["nom"]))
        return {"pas": PAS_AXE_M, "coms": list(noms), "axes": liste, "total": sum(a["n"] for a in liste)}
    if visuel == "liste":
        noms = [x for x in cols if not x.startswith("_")]
        lignes, pied = [], None
        for r in rows:
            ligne = [r[i[x]] if isinstance(r[i[x]], str) else nb(r[i[x]]) for x in noms]
            if "_pied" in i and r[i["_pied"]]:
                pied = ligne
            else:
                lignes.append(ligne)
        out = {"colonnes": noms, "lignes": lignes}
        if pied:
            out["pied"] = pied
        return out
    raise ValueError(f"visuel inconnu : {visuel}")


PAS_AXE_M = 100   # largeur d'une tranche le long d'un axe routier, en mètres


def somme(payload):
    """Total d'un payload (pour les contrôles de cohérence)."""
    if "axes" in payload:
        return payload["total"]
    if "series" in payload and "labels" in payload:
        return sum(sum(s["v"]) for s in payload["series"])
    if "series" in payload:
        return sum(sum(s["v"]) for s in payload["series"])
    if "lignes" in payload:
        return sum(sum(l) for l in payload["v"])
    if isinstance(payload["v"], dict):
        return sum(payload["v"].values())
    if isinstance(payload["v"], list):
        return sum(payload["v"]) + (payload.get("nd") or {}).get("n", 0)
    return payload["v"]


def calculer(con, catalogue, annees, territoires, journal):
    donnees = {}
    pers = periodes(annees)
    for meta in catalogue["indicateurs"]:
        sql = (CALCULS / f"{meta['id']}.sql").read_text(encoding="utf-8")
        fixe = meta.get("fixe")
        t_ok = ["FR"] if fixe == "territoire" else territoires
        p_ok = ["tout"] if fixe == "periode" else pers
        tranches = {}
        for t in t_ok:
            for p in p_ok:
                a0, a1 = (min(annees), max(annees)) if p == "tout" else (int(p), int(p))
                cols, rows = executer(con, sql, a0, a1, t)
                payload = former(meta["visuel"], cols, rows)
                if meta["visuel"] in ("chiffre", "jauge") and p != "tout" and (int(p) - 1) in annees:
                    c2, r2 = executer(con, sql, int(p) - 1, int(p) - 1, t)
                    prec = former(meta["visuel"], c2, r2)["v"]
                    payload["prec"] = prec
                    if meta["unite"] == "%":
                        payload["dpts"] = round(payload["v"] - prec, 1)  # écart en points de pourcentage
                    elif prec:
                        # un taux (colonne « effectif ») : évolution calculée sur les valeurs non arrondies
                        v0, v1 = (r2[0][0], rows[0][0]) if "effectif" in cols else (prec, payload["v"])
                        payload["var"] = round(100 * (v1 - v0) / v0, 1)
                if "effectif" in cols and p == "tout":
                    payload["per"] = f"moyenne annuelle {a0}-{a1}"
                if meta["visuel"] == "courbe" and fixe != "periode" and p != "tout" and (int(p) - 1) in annees:
                    # Courbe mensuelle : on ajoute à chaque série la même série pour l'année précédente (N-1),
                    # rangée dans le même ordre des libellés ; le site la dessine en pointillés.
                    c2, r2 = executer(con, sql, int(p) - 1, int(p) - 1, t)
                    avant = former("courbe", c2, r2)
                    par_nom = {s["nom"]: dict(zip(avant["labels"], s["v"])) for s in avant["series"]}
                    for s in payload["series"]:
                        if s["nom"] in par_nom:
                            s["prec"] = [par_nom[s["nom"]].get(x, 0) for x in payload["labels"]]
                tranches[f"{t}|{p}"] = payload
        donnees[meta["id"]] = tranches
        journal(f"  {meta['id']} {meta['nom']} : {len(tranches)} tranches")
    return donnees


# ------------------------------------------------------------------ communes
INDICATEURS_COMMUNE = ("G01", "G02", "G03", "G04", "G05", "G08", "Q01", "Q02")


def calculer_communes(con, annees):
    """Données à l'échelle d'une commune (sélecteur « Commune » du site), un fichier par département.

    Seuls sont fournis les indicateurs dont les effectifs ont un sens pour une commune : les cinq chiffres clés,
    les accidents par mois (avec l'année précédente) et les personnes tuées par année. Tous les totaux sont calculés
    en SQL ; Python ne fait que ranger les résultats dans la forme attendue par le site."""
    mois = [r[0] for r in con.execute("select libelle from dico where col = 'mois' order by ordre").fetchall()]
    con.execute("create or replace temp table cm as select com as commune, max(dep) as dep, an, mois, count(*) as acc, "
                "sum(nb_tues) as tues, sum(nb_hosp) as hosp, sum(nb_legers) as leg from acc where com is not null group by com, an, mois")
    con.execute("create or replace temp table per(p varchar, a0 integer, a1 integer)")
    for a in annees:
        con.execute("insert into per values (?, ?, ?)", [str(a), a, a])
    con.execute("insert into per values ('tout', ?, ?)", [annees[0], annees[-1]])
    # communes présentes dans le référentiel INSEE, avec au moins un accident
    con.execute("create or replace temp table lst as select m.commune, max(m.dep) as dep, any_value(c.nom) as nom from cm m "
                "join communes c on c.code = m.commune group by m.commune")
    con.execute("create or replace temp table cp as select l.commune, l.dep, per.p, per.a0, per.a1, "
                "coalesce(sum(m.acc), 0) as acc, coalesce(sum(m.tues), 0) as tues, coalesce(sum(m.hosp), 0) as hosp, "
                "coalesce(sum(m.leg), 0) as leg from lst l cross join per left join cm m "
                "on m.commune = l.commune and m.an between per.a0 and per.a1 group by l.commune, l.dep, per.p, per.a0, per.a1")
    rows = con.execute("""
        select a.commune, a.dep, a.p, a.acc, a.tues, a.hosp, a.leg,
               round(100.0 * a.tues / nullif(a.acc, 0), 1),
               b.acc, b.tues, b.hosp, b.leg, round(100.0 * b.tues / nullif(b.acc, 0), 1)
        from cp a left join cp b on b.commune = a.commune and b.a0 = a.a0 - 1 and b.a1 = a.a1 - 1 and a.p <> 'tout'
        order by a.dep, a.commune, a.p""").fetchall()
    mensuel = {}
    for commune, p, m, n in con.execute("""
        select l.commune, per.p, d.code, coalesce(sum(m.acc), 0) from lst l cross join per cross join
          (select cast(code as integer) as code from dico where col = 'mois') d
        left join cm m on m.commune = l.commune and m.mois = d.code and m.an between per.a0 and per.a1
        group by l.commune, per.p, d.code order by l.commune, per.p, d.code""").fetchall():
        mensuel.setdefault((commune, p), []).append(nb(n))
    annuel = {}
    for commune, a, n in con.execute("""
        select l.commune, cast(y.an as varchar), coalesce(sum(m.tues), 0) from lst l cross join
          (select unnest(?) as an) y left join cm m on m.commune = l.commune and m.an = y.an
        group by l.commune, y.an order by l.commune, y.an""", [annees]).fetchall():
        annuel.setdefault(commune, []).append(nb(n))
    noms = {r[0]: (r[1], r[2]) for r in con.execute("select commune, dep, nom from lst").fetchall()}
    par_dep = {}
    for c, (dep, nom) in noms.items():
        par_dep.setdefault(dep, {"communes": [], "tranches": {i: {} for i in INDICATEURS_COMMUNE}})["communes"].append([c, nom])
    for commune, dep, p, acc, tues, hosp, leg, ratio, bacc, btues, bhosp, bleg, bratio in rows:
        tr = par_dep[dep]["tranches"]
        cle = f"c{commune}|{p}"
        a_prec = bacc is not None and p != "tout" and (int(p) - 1) in annees
        for i, v, pv in (("G01", acc, bacc), ("G02", tues, btues), ("G03", hosp, bhosp), ("G04", leg, bleg), ("G05", ratio or 0, bratio or 0)):
            pay = {"v": nb(v)}
            if a_prec:
                pay["prec"] = nb(pv)
                if pv:
                    pay["var"] = round(100 * (v - pv) / pv, 1)
            tr[i][cle] = pay
        serie = {"nom": "Valeur", "v": mensuel[(commune, p)]}
        if p != "tout" and (int(p) - 1) in annees:
            serie["prec"] = mensuel[(commune, str(int(p) - 1))]
        tr["Q01"][cle] = {"labels": mois, "series": [serie]}
        if p == "tout":
            tr["Q02"][cle] = {"labels": [str(a) for a in annees], "series": [{"nom": "Valeur", "v": annuel[commune]}]}
    # Taux de mortalité : seulement la moyenne de toutes les années (sur une seule, un tué ferait varier le taux du simple
    # au centuple). Les tués des communes disparues vont à leur commune actuelle, dont la population INSEE les inclut ;
    # ceux des arrondissements comptent aussi pour leur ville (Paris, Lyon, Marseille).
    con.execute("""create or replace temp table tc as
        with a as (select coalesce(p.actuel, a.com) as code, a.nb_tues from acc a left join passage p on p.ancien = a.com where a.com is not null)
        select code, sum(nb_tues) as tues from (
          select code, nb_tues from a union all
          select case when code like '751%' then '75056' when code like '6938%' then '69123' else '13055' end, nb_tues
          from a where code like '751%' or code like '6938%' or code like '132%') group by code""")
    for commune, taux, tues, actuel, propres, habitants in con.execute("""
        select l.commune, cast(100000.0 * tc.tues / nullif(h.n, 0) as double), tc.tues, co.nom, s.n, h.n
        from lst l left join passage p on p.ancien = l.commune left join communes co on co.code = p.actuel
        left join tc on tc.code = l.commune left join (select commune, sum(tues) as n from cm group by commune) s on s.commune = l.commune
        left join (select com, sum(habitants) as n from popcom group by com) h on h.com = l.commune""").fetchall():
        if actuel:
            pay = {"msg": f"Cette commune fait aujourd'hui partie de {actuel} : son taux est calculé avec celui de cette commune."}
        elif habitants == 0:   # villages détruits de la Meuse
            pay = {"msg": "Cette commune n'a aucun habitant : le taux ne peut pas être calculé."}
        elif taux is None:
            pay = {"msg": "Population non disponible pour cette commune."}
        else:
            pay = {"v": nb(taux), "per": f"moyenne annuelle {annees[0]}-{annees[-1]}"}
            if tues < PETIT_EFFECTIF:
                pay["faible"] = nb(tues)
            if commune in ("75056", "69123", "13055"):
                pay["note"] = f"Taux de toute la ville, arrondissements compris ({nb(tues)} tués)."
            elif tues != propres:
                pay["note"] = f"Compte aussi les tués des communes fusionnées avec elle ({nb(tues)} en tout)."
        par_dep[noms[commune][0]]["tranches"]["G08"][f"c{commune}|tout"] = pay
    for d in par_dep.values():
        d["communes"].sort(key=lambda x: x[1].lower())
    return par_dep


def controles_communes(con, par_dep, donnees):
    """Accidents des communes listées + accidents des communes sans nom = total du département."""
    res = []
    hors = dict(con.execute("select dep, count(*) from acc where com is null or com not in (select commune from lst) group by dep").fetchall())
    for dep, d in par_dep.items():
        somme_c = sum(t["v"] for k, t in d["tranches"]["G01"].items() if k.endswith("|tout"))
        total = donnees["G01"].get(f"d{dep}|tout", {}).get("v")
        res.append((f"Communes du département {dep} : somme = total", somme_c + hors.get(dep, 0) == total, f"{somme_c} + {hors.get(dep, 0)} contre {total}"))
    villes = "('75056', '69123', '13055')"
    attribues = con.execute(f"select sum(tues) from tc where code not in {villes}").fetchone()[0]
    ville_entiere = con.execute(f"select coalesce(sum(nb_tues), 0) from acc where com in {villes}").fetchone()[0]
    sans = con.execute("select coalesce(sum(nb_tues), 0) from acc where com is null").fetchone()[0]
    total = con.execute("select sum(nb_tues) from acc").fetchone()[0]
    res.append(("Tués rattachés aux communes pour le taux = total", attribues + ville_entiere + sans == total, f"{attribues} + {ville_entiere} + {sans} contre {total}"))
    muettes = sum("msg" in t and "Population" in t["msg"] for d in par_dep.values() for t in d["tranches"]["G08"].values())
    res.append(("Communes sans population", muettes == 0, f"{muettes} commune(s)"))
    return res


# ------------------------------------------------------------------ contrôles sur les JSON produits
def controles_json(donnees, annees, territoires):
    res = []

    def egal(nom, a, b):
        res.append((nom, a == b, f"{a} contre {b}"))

    for t, tr in donnees["O11"].items():
        axes = tr["axes"]
        ok = all(sum(x[1] for x in a["pk"]) == a["n"] and sum(x[2] for x in a["pk"]) == a["tues"] for a in axes)
        res.append((f"Axes {t} : le total de chaque axe égale la somme de ses tranches", ok, ""))
        g = donnees["G01"].get(t, {}).get("v")
        if g is not None:
            res.append((f"Axes {t} : accidents placés sur un axe ≤ total des accidents", tr["total"] <= g, f"{tr['total']} contre {g}"))

    for p in periodes(annees):
        g01 = donnees["G01"][f"FR|{p}"]["v"]
        g02 = donnees["G02"][f"FR|{p}"]["v"]
        egal(f"Accidents {p} : somme des régions = total", somme(donnees["O02"][f"FR|{p}"]), g01)
        egal(f"Accidents {p} : somme des mois = total", somme(donnees["Q01"][f"FR|{p}"]), g01)
        egal(f"Accidents {p} : somme des jours = total", somme(donnees["Q03"][f"FR|{p}"]), g01)
        egal(f"Accidents {p} : somme de la carte heures × jours = total", somme(donnees["Q04"][f"FR|{p}"]), g01)
        egal(f"Accidents {p} : somme des catégories de route = total", somme(donnees["O04"][f"FR|{p}"]), g01)
        egal(f"Accidents {p} : somme des conditions atmosphériques = total", somme(donnees["K01"][f"FR|{p}"]), g01)
        egal(f"Accidents {p} : somme des types de collision = total", somme(donnees["C01"][f"FR|{p}"]), g01)
        egal(f"Tués {p} : somme par catégorie de route = total", somme(donnees["O05"][f"FR|{p}"]), g02)
        tues_u03 = next(s for s in donnees["U03"][f"FR|{p}"]["series"] if s["nom"] == "Tué")
        egal(f"Tués {p} : somme par catégorie d'usager = total", sum(tues_u03["v"]), g02)
        e = donnees["G07"][f"FR|{p}"]["v"]
        egal(f"Tués {p} : dernière étape de l'entonnoir = total", e[3], g02)
        for t in territoires:
            if t == "FR" or t.startswith("d"):
                continue
            a = donnees["G01"][f"{t}|{p}"]["v"]
            b = donnees["O02"][f"FR|{p}"]
            nom = REGIONS[t]
            egal(f"Accidents {p} en {nom} : tranche régionale = classement des régions", a, b["v"][b["cat"].index(nom)])
    # Départements : la somme des départements d'une région = le total de la région.
    for p in periodes(annees):
        for reg in REGIONS:
            deps = [f"d{d}" for d, _, r in DEPARTEMENTS if r == reg]
            egal(f"Accidents {p} en {REGIONS[reg]} : somme des départements = total de la région",
                 sum(donnees["G01"][f"{d}|{p}"]["v"] for d in deps), donnees["G01"][f"{reg}|{p}"]["v"])
    # Communes : toutes les lignes (y compris « Autres communes ») recomposent le total du territoire.
    for p in periodes(annees):
        for t in territoires:
            liste = donnees["O08"][f"{t}|{p}"]
            k = liste["colonnes"].index("Accidents")
            egal(f"Accidents {p} ({t}) : somme des communes = total", sum(l[k] for l in liste["lignes"]) + (liste["pied"][k] if "pied" in liste else 0),
                 donnees["G01"][f"{t}|{p}"]["v"])
    # Axes : la somme des axes (avec « Autres ») = autoroutes + nationales de la répartition par catégorie de route.
    cat_a, cat_n = DICO["catr"][1], DICO["catr"][2]
    for p in periodes(annees):
        o04 = donnees["O04"][f"FR|{p}"]
        attendu = sum(o04["v"][o04["cat"].index(x)] for x in (cat_a, cat_n) if x in o04["cat"])
        egal(f"Accidents {p} : somme des axes numérotés = autoroutes + nationales", sum(donnees["O09"][f"FR|{p}"]["v"]), attendu)
    # Taux de mortalité : la courbe annuelle et le chiffre clé donnent la même valeur.
    for t in territoires:
        q07 = donnees["Q07"][f"{t}|tout"]
        for a in annees:
            egal(f"Taux de mortalité {a} ({t}) : courbe = chiffre clé", q07["series"][0]["v"][q07["labels"].index(str(a))], donnees["G08"][f"{t}|{a}"]["v"])
    # Courbe mensuelle : la série N-1 d'une année est la série de l'année précédente.
    for a in annees[1:]:
        q01 = donnees["Q01"][f"FR|{a}"]["series"][0]
        egal(f"Accidents par mois {a} : série N-1 = total {a - 1}", sum(q01["prec"]), donnees["G01"][f"FR|{a - 1}"]["v"])
    for a in annees:
        q02 = donnees["Q02"]["FR|tout"]
        egal(f"Tués {a} : courbe annuelle = total", q02["series"][0]["v"][q02["labels"].index(str(a))], donnees["G02"][f"FR|{a}"]["v"])
    return res


# ------------------------------------------------------------------ principal
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", choices=["fictif", "officiel"], default="fictif")
    args = ap.parse_args()
    t0 = time.time()
    dossier = RACINE / "donnees" / args.source
    if not any(dossier.glob("caracteristiques-*.csv")):
        sys.exit(f"Aucun fichier dans {dossier}. Phase 1 : python construction/generer_fictif.py")
    fictif = args.source == "fictif"
    if fictif:
        source = {"nom": "Données fictives de démonstration", "licence": "Aucune : données inventées",
                  "url": "", "millesime": "", "extraction": "",
                  "description": "Générées par construction/generer_fictif.py avec la structure des fichiers officiels de l'ONISR. Aucune valeur statistique."}
    else:
        source = json.loads((dossier / "SOURCE.json").read_text(encoding="utf-8"))

    con = duckdb.connect()
    print("Chargement…")
    charger(con, dossier)
    annees = [r[0] for r in con.execute("select distinct an from acc where an is not null order by an").fetchall()]
    n_acc = con.execute("select count(*) from acc").fetchone()[0]
    print(f"  {n_acc} accidents, années {annees[0]}-{annees[-1]}")

    echecs = 0
    print("Contrôles sur les tables…")
    for nom, ok, detail in controles_tables(con):
        if not ok:
            echecs += 1
            print(f"  ÉCHEC  {nom} : {detail}")
    print(f"  {'tous réussis' if not echecs else str(echecs) + ' échec(s)'}")

    catalogue = json.loads((Path(__file__).parent / "catalogue.json").read_text(encoding="utf-8"))
    nom_reg = sorted(REGIONS.items(), key=lambda x: x[1])
    nom_dep = sorted(((code, nom) for code, nom, _ in DEPARTEMENTS), key=lambda x: x[0])
    territoires = ["FR"] + [c for c, _ in nom_reg] + [f"d{c}" for c, _ in nom_dep]
    print("Calcul des indicateurs…")
    donnees = calculer(con, catalogue, annees, territoires, lambda m: None)

    print("Communes…")
    par_dep = calculer_communes(con, annees)
    print(f"  {sum(len(d['communes']) for d in par_dep.values())} communes avec au moins un accident, {len(par_dep)} départements")

    print("Contrôles sur les JSON…")
    ecarts = [(n, d) for n, ok, d in controles_json(donnees, annees, territoires) + controles_communes(con, par_dep, donnees) if not ok]
    for n, d in ecarts[:10]:
        print(f"  ÉCHEC  {n} : {d}")
    echecs += len(ecarts)
    print(f"  {'tous réussis' if not ecarts else str(len(ecarts)) + ' échec(s)'}")
    if echecs:
        sys.exit("Construction interrompue : des contrôles ont échoué, rien n'a été écrit.")

    # --- écriture
    SITE_DATA.mkdir(parents=True, exist_ok=True)
    for ancien in list(SITE_DATA.glob("*.json")) + list((SITE_DATA / "communes").glob("*.json")):
        ancien.unlink()
    genere = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    sources_colonnes = {}
    for meta in catalogue["indicateurs"]:
        i = meta["id"]
        corps = {"id": i, "fictif": fictif, "visuel": meta["visuel"], "fixe": meta.get("fixe"), "tranches": donnees[i]}
        (SITE_DATA / f"{i}.json").write_text(json.dumps(corps, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
    dossier_com = SITE_DATA / "communes"
    dossier_com.mkdir(exist_ok=True)
    for dep, d in par_dep.items():
        (dossier_com / f"{dep}.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
    effectifs = {t: con.execute(f"select count(*) from acc where {filtre(annees[0], annees[-1], t)}").fetchone()[0] for t in territoires}
    meta_site = {
        "fictif": fictif, "genere": genere, "annees": annees, "source": source,
        "source_population": json.loads((RACINE / "donnees" / "officiel" / "SOURCE_POPULATION.json").read_text(encoding="utf-8")),
        "periodes": [{"id": str(a), "nom": str(a)} for a in annees] + [{"id": "tout", "nom": f"Toutes les années ({annees[0]}-{annees[-1]})"}],
        "territoires": [{"id": "FR", "nom": "France entière", "groupe": ""}]
                       + [{"id": c, "nom": n, "groupe": "Régions"} for c, n in nom_reg]
                       + [{"id": f"d{c}", "nom": f"{n} ({c})", "groupe": "Départements"} for c, n in nom_dep],
        "noms_regions": REGIONS,
        "effectifs": {"accidents": n_acc,
                      "usagers": con.execute("select count(*) from usagers").fetchone()[0],
                      "vehicules": con.execute("select count(*) from vehicules").fetchone()[0]},
        "rupture2019": "Depuis 2018, la qualification de « blessé hospitalisé » n'est pas comparable à celle des années précédentes ; l'indicateur n'est plus labellisé depuis 2019.",
    }
    (SITE_DATA / "meta.json").write_text(json.dumps(meta_site, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
    cat_site = dict(catalogue)
    (SITE_DATA / "catalogue.json").write_text(json.dumps(cat_site, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")
    taille = sum(f.stat().st_size for f in SITE_DATA.rglob("*.json"))
    print(f"Terminé en {time.time() - t0:.1f} s : {len(catalogue['indicateurs'])} indicateurs, {taille / 1e6:.1f} Mo dans site/data/")


if __name__ == "__main__":
    main()
