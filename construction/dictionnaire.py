"""Dictionnaire des codes des bases annuelles des accidents corporels (ONISR / BAAC).

Source : « Description des bases de données annuelles des accidents corporels de la
circulation routière, années 2005 à 2023 », ONISR, 23 octobre 2024. Les codes et libellés
ci-dessous reprennent ce document. Le même dictionnaire sert au générateur de données
fictives et au chargement des vraies données (phase 2).
"""

# Valeurs « non renseigné » : -1 partout, 0 pour le motif du trajet (le document donne
# « -1 Non renseigné » et « 0 Non renseigné »).
CODES_ND = {"trajet": {-1, 0}}

DICO = {
    "lum": {1: "Plein jour", 2: "Crépuscule ou aube", 3: "Nuit sans éclairage public",
            4: "Nuit, éclairage public éteint", 5: "Nuit, éclairage public allumé"},
    "agg": {1: "Hors agglomération", 2: "En agglomération"},
    "int": {1: "Hors intersection", 2: "Intersection en X", 3: "Intersection en T",
            4: "Intersection en Y", 5: "Intersection à plus de 4 branches", 6: "Giratoire",
            7: "Place", 8: "Passage à niveau", 9: "Autre intersection"},
    "atm": {-1: "Non renseigné", 1: "Normale", 2: "Pluie légère", 3: "Pluie forte",
            4: "Neige, grêle", 5: "Brouillard, fumée", 6: "Vent fort, tempête",
            7: "Temps éblouissant", 8: "Temps couvert", 9: "Autre"},
    "col": {-1: "Non renseigné", 1: "Deux véhicules, frontale", 2: "Deux véhicules, par l'arrière",
            3: "Deux véhicules, par le côté", 4: "Trois véhicules ou plus, en chaîne",
            5: "Trois véhicules ou plus, collisions multiples", 6: "Autre collision",
            7: "Sans collision"},
    "catr": {1: "Autoroute", 2: "Route nationale", 3: "Route départementale",
             4: "Voie communale", 5: "Hors réseau public",
             6: "Parc de stationnement ouvert au public", 7: "Route de métropole urbaine",
             9: "Autre"},
    "circ": {-1: "Non renseigné", 1: "À sens unique", 2: "Bidirectionnelle",
             3: "À chaussées séparées", 4: "Voies d'affectation variable"},
    "vosp": {-1: "Non renseigné", 0: "Sans objet", 1: "Piste cyclable", 2: "Bande cyclable",
             3: "Voie réservée"},
    "prof": {-1: "Non renseigné", 1: "Plat", 2: "Pente", 3: "Sommet de côte", 4: "Bas de côte"},
    "plan": {-1: "Non renseigné", 1: "Partie rectiligne", 2: "Courbe à gauche",
             3: "Courbe à droite", 4: "En « S »"},
    "surf": {-1: "Non renseigné", 1: "Normale", 2: "Mouillée", 3: "Flaques", 4: "Inondée",
             5: "Enneigée", 6: "Boue", 7: "Verglacée", 8: "Corps gras, huile", 9: "Autre"},
    "infra": {-1: "Non renseigné", 0: "Aucun", 1: "Souterrain, tunnel", 2: "Pont, autopont",
              3: "Bretelle d'échangeur", 4: "Voie ferrée", 5: "Carrefour aménagé",
              6: "Zone piétonne", 7: "Zone de péage", 8: "Chantier", 9: "Autre"},
    "situ": {-1: "Non renseigné", 0: "Aucune", 1: "Sur chaussée", 2: "Sur bande d'arrêt d'urgence",
             3: "Sur accotement", 4: "Sur trottoir", 5: "Sur piste cyclable",
             6: "Sur autre voie spéciale", 8: "Autre"},
    "senc": {-1: "Non renseigné", 0: "Inconnu", 1: "Repère croissant", 2: "Repère décroissant",
             3: "Absence de repère"},
    "catv": {0: "Indéterminable", 1: "Bicyclette", 2: "Cyclomoteur (< 50 cm³)",
             3: "Voiturette", 7: "Voiture seule", 10: "Utilitaire léger",
             13: "Poids lourd (3,5 à 7,5 t)", 14: "Poids lourd (> 7,5 t)",
             15: "Poids lourd avec remorque", 16: "Tracteur routier seul",
             17: "Tracteur routier avec semi-remorque", 20: "Engin spécial",
             21: "Tracteur agricole", 30: "Scooter (< 50 cm³)",
             31: "Moto (50 à 125 cm³)", 32: "Scooter (50 à 125 cm³)", 33: "Moto (> 125 cm³)",
             34: "Scooter (> 125 cm³)", 35: "Quad léger", 36: "Quad lourd", 37: "Autobus",
             38: "Autocar", 39: "Train", 40: "Tramway", 41: "Trois-roues (< 50 cm³)",
             42: "Trois-roues (50 à 125 cm³)", 43: "Trois-roues (> 125 cm³)",
             50: "Trottinette ou EDP à moteur", 60: "EDP sans moteur", 80: "Vélo à assistance électrique",
             99: "Autre véhicule"},
    "obs": {-1: "Non renseigné", 0: "Sans objet", 1: "Véhicule en stationnement", 2: "Arbre",
            3: "Glissière métallique", 4: "Glissière béton", 5: "Autre glissière",
            6: "Bâtiment, mur, pile de pont", 7: "Support de signalisation ou poste d'appel",
            8: "Poteau", 9: "Mobilier urbain", 10: "Parapet", 11: "Îlot, refuge, borne haute",
            12: "Bordure de trottoir", 13: "Fossé, talus, paroi rocheuse",
            14: "Autre obstacle sur chaussée", 15: "Autre obstacle sur trottoir ou accotement",
            16: "Sortie de chaussée sans obstacle", 17: "Buse, tête d'aqueduc"},
    "obsm": {-1: "Non renseigné", 0: "Aucun", 1: "Piéton", 2: "Véhicule", 4: "Véhicule sur rail",
             5: "Animal domestique", 6: "Animal sauvage", 9: "Autre"},
    "choc": {-1: "Non renseigné", 0: "Aucun", 1: "Avant", 2: "Avant droit", 3: "Avant gauche",
             4: "Arrière", 5: "Arrière droit", 6: "Arrière gauche", 7: "Côté droit",
             8: "Côté gauche", 9: "Chocs multiples (tonneaux)"},
    "manv": {-1: "Non renseigné", 0: "Inconnue", 1: "Sans changement de direction",
             2: "Même sens, même file", 3: "Entre deux files", 4: "En marche arrière",
             5: "À contresens", 6: "En franchissant le terre-plein central",
             7: "Couloir de bus, même sens", 8: "Couloir de bus, sens inverse",
             9: "En s'insérant", 10: "En faisant demi-tour", 11: "Changeant de file à gauche",
             12: "Changeant de file à droite", 13: "Déporté à gauche", 14: "Déporté à droite",
             15: "Tournant à gauche", 16: "Tournant à droite", 17: "Dépassant à gauche",
             18: "Dépassant à droite", 19: "Traversant la chaussée",
             20: "Manœuvre de stationnement", 21: "Manœuvre d'évitement", 22: "Ouverture de porte",
             23: "Arrêté (hors stationnement)", 24: "En stationnement avec occupants",
             25: "Circulant sur trottoir", 26: "Autres manœuvres"},
    "motor": {-1: "Non renseigné", 0: "Inconnue", 1: "Hydrocarbures", 2: "Hybride électrique",
              3: "Électrique", 4: "Hydrogène", 5: "Humaine", 6: "Autre"},
    "catu": {1: "Conducteur", 2: "Passager", 3: "Piéton"},
    "grav": {1: "Indemne", 2: "Tué", 3: "Blessé hospitalisé", 4: "Blessé léger"},
    "sexe": {-1: "Non renseigné", 1: "Masculin", 2: "Féminin"},  # -1 : usagers en fuite (depuis 2021)
    "trajet": {-1: "Non renseigné", 0: "Non renseigné", 1: "Domicile, travail", 2: "Domicile, école",
               3: "Courses, achats", 4: "Utilisation professionnelle", 5: "Promenade, loisirs",
               9: "Autre"},
    "secu": {-1: "Non renseigné", 0: "Aucun équipement", 1: "Ceinture", 2: "Casque",
             3: "Dispositif enfants", 4: "Gilet réfléchissant", 5: "Airbag (2RM/3RM)",
             6: "Gants (2RM/3RM)", 7: "Gants et airbag (2RM/3RM)", 8: "Non déterminable",
             9: "Autre"},
    "locp": {-1: "Non renseigné", 0: "Sans objet", 1: "Chaussée, à plus de 50 m d'un passage",
             2: "Chaussée, à moins de 50 m d'un passage", 3: "Passage sans signalisation lumineuse",
             4: "Passage avec signalisation lumineuse", 5: "Sur trottoir", 6: "Sur accotement",
             7: "Sur refuge ou bande d'arrêt d'urgence", 8: "Sur contre-allée", 9: "Inconnue"},
    "actp": {-1: "Non renseigné", 0: "Non renseigné ou sans objet", 1: "Sens du véhicule heurtant",
             2: "Sens inverse du véhicule", 3: "Traversant", 4: "Masqué", 5: "Jouant, courant",
             6: "Avec animal", 9: "Autre", "A": "Monte ou descend du véhicule", "B": "Inconnue"},
    "etatp": {-1: "Non renseigné", 1: "Seul", 2: "Accompagné", 3: "En groupe"},
}

# Variables de chaque fichier, dans l'ordre du document (secu1 à secu3 et etatp compris).
COLONNES = {
    "caracteristiques": ["Num_Acc", "jour", "mois", "an", "hrmn", "lum", "dep", "com", "agg",
                         "int", "atm", "col", "adr", "lat", "long"],
    "lieux": ["Num_Acc", "catr", "voie", "v1", "v2", "circ", "nbv", "vosp", "prof", "pr", "pr1",
              "plan", "lartpc", "larrout", "surf", "infra", "situ", "vma"],
    "vehicules": ["Num_Acc", "id_vehicule", "num_veh", "senc", "catv", "obs", "obsm", "choc",
                  "manv", "motor", "occutc"],
    "usagers": ["Num_Acc", "id_usager", "id_vehicule", "num_veh", "place", "catu", "grav",
                "sexe", "an_nais", "trajet", "secu1", "secu2", "secu3", "locp", "actp", "etatp"],
}

# Colonne de chaque fichier -> clé du dictionnaire (pour le contrôle « code hors dictionnaire »).
# Les vrais fichiers contiennent « -1 » (non renseigné) pour ces variables, même si le document de
# description ne le prévoit pas. On l'ajoute au dictionnaire pour que ces lignes restent comptées.
for _col in ("lum", "int", "catr", "catv", "grav"):
    DICO[_col] = {-1: "Non renseigné", **DICO[_col]}
# Codes 7 et 8 de l'action du piéton : présents dans les fichiers (environ 200 lignes en 2019-2025)
# mais absents du document de description. Aucun indicateur n'utilise cette variable.
DICO["actp"].update({7: "Code non documenté (7)", 8: "Code non documenté (8)"})

CODES_PAR_COLONNE = {
    "caracteristiques": {"lum": "lum", "agg": "agg", "int": "int", "atm": "atm", "col": "col"},
    "lieux": {"catr": "catr", "circ": "circ", "vosp": "vosp", "prof": "prof", "plan": "plan",
              "surf": "surf", "infra": "infra", "situ": "situ"},
    "vehicules": {"senc": "senc", "catv": "catv", "obs": "obs", "obsm": "obsm", "choc": "choc",
                  "manv": "manv", "motor": "motor"},
    "usagers": {"catu": "catu", "grav": "grav", "sexe": "sexe", "trajet": "trajet",
                "secu1": "secu", "secu2": "secu", "secu3": "secu", "locp": "locp",
                "actp": "actp", "etatp": "etatp"},
}

# Régions (nomenclature à 13 régions métropolitaines + 5 départements d'outre-mer).
REGIONS = {
    "84": "Auvergne-Rhône-Alpes", "27": "Bourgogne-Franche-Comté", "53": "Bretagne",
    "24": "Centre-Val de Loire", "94": "Corse", "44": "Grand Est", "32": "Hauts-de-France",
    "11": "Île-de-France", "28": "Normandie", "75": "Nouvelle-Aquitaine", "76": "Occitanie",
    "52": "Pays de la Loire", "93": "Provence-Alpes-Côte d'Azur",
    "01": "Guadeloupe", "02": "Martinique", "03": "Guyane", "04": "La Réunion", "06": "Mayotte",
    # Collectivités d'outre-mer : présentes dans les bases depuis 2019 (description simplifiée).
    "975": "Saint-Pierre-et-Miquelon", "977": "Saint-Barthélemy", "978": "Saint-Martin",
    "986": "Wallis-et-Futuna", "987": "Polynésie française", "988": "Nouvelle-Calédonie",
}

# Départements : (code, nom, région)
DEPARTEMENTS = [
    ("01", "Ain", "84"), ("02", "Aisne", "32"), ("03", "Allier", "84"), ("04", "Alpes-de-Haute-Provence", "93"),
    ("05", "Hautes-Alpes", "93"), ("06", "Alpes-Maritimes", "93"), ("07", "Ardèche", "84"), ("08", "Ardennes", "44"),
    ("09", "Ariège", "76"), ("10", "Aube", "44"), ("11", "Aude", "76"), ("12", "Aveyron", "76"),
    ("13", "Bouches-du-Rhône", "93"), ("14", "Calvados", "28"), ("15", "Cantal", "84"), ("16", "Charente", "75"),
    ("17", "Charente-Maritime", "75"), ("18", "Cher", "24"), ("19", "Corrèze", "75"), ("21", "Côte-d'Or", "27"),
    ("22", "Côtes-d'Armor", "53"), ("23", "Creuse", "75"), ("24", "Dordogne", "75"), ("25", "Doubs", "27"),
    ("26", "Drôme", "84"), ("27", "Eure", "28"), ("28", "Eure-et-Loir", "24"), ("29", "Finistère", "53"),
    ("2A", "Corse-du-Sud", "94"), ("2B", "Haute-Corse", "94"), ("30", "Gard", "76"), ("31", "Haute-Garonne", "76"),
    ("32", "Gers", "76"), ("33", "Gironde", "75"), ("34", "Hérault", "76"), ("35", "Ille-et-Vilaine", "53"),
    ("36", "Indre", "24"), ("37", "Indre-et-Loire", "24"), ("38", "Isère", "84"), ("39", "Jura", "27"),
    ("40", "Landes", "75"), ("41", "Loir-et-Cher", "24"), ("42", "Loire", "84"), ("43", "Haute-Loire", "84"),
    ("44", "Loire-Atlantique", "52"), ("45", "Loiret", "24"), ("46", "Lot", "76"), ("47", "Lot-et-Garonne", "75"),
    ("48", "Lozère", "76"), ("49", "Maine-et-Loire", "52"), ("50", "Manche", "28"), ("51", "Marne", "44"),
    ("52", "Haute-Marne", "44"), ("53", "Mayenne", "52"), ("54", "Meurthe-et-Moselle", "44"), ("55", "Meuse", "44"),
    ("56", "Morbihan", "53"), ("57", "Moselle", "44"), ("58", "Nièvre", "27"), ("59", "Nord", "32"),
    ("60", "Oise", "32"), ("61", "Orne", "28"), ("62", "Pas-de-Calais", "32"), ("63", "Puy-de-Dôme", "84"),
    ("64", "Pyrénées-Atlantiques", "75"), ("65", "Hautes-Pyrénées", "76"), ("66", "Pyrénées-Orientales", "76"),
    ("67", "Bas-Rhin", "44"), ("68", "Haut-Rhin", "44"), ("69", "Rhône", "84"), ("70", "Haute-Saône", "27"),
    ("71", "Saône-et-Loire", "27"), ("72", "Sarthe", "52"), ("73", "Savoie", "84"), ("74", "Haute-Savoie", "84"),
    ("75", "Paris", "11"), ("76", "Seine-Maritime", "28"), ("77", "Seine-et-Marne", "11"), ("78", "Yvelines", "11"),
    ("79", "Deux-Sèvres", "75"), ("80", "Somme", "32"), ("81", "Tarn", "76"), ("82", "Tarn-et-Garonne", "76"),
    ("83", "Var", "93"), ("84", "Vaucluse", "93"), ("85", "Vendée", "52"), ("86", "Vienne", "75"),
    ("87", "Haute-Vienne", "75"), ("88", "Vosges", "44"), ("89", "Yonne", "27"), ("90", "Territoire de Belfort", "27"),
    ("91", "Essonne", "11"), ("92", "Hauts-de-Seine", "11"), ("93", "Seine-Saint-Denis", "11"),
    ("94", "Val-de-Marne", "11"), ("95", "Val-d'Oise", "11"),
    ("971", "Guadeloupe", "01"), ("972", "Martinique", "02"), ("973", "Guyane", "03"),
    ("974", "La Réunion", "04"), ("976", "Mayotte", "06"),
    ("975", "Saint-Pierre-et-Miquelon", "975"), ("977", "Saint-Barthélemy", "977"), ("978", "Saint-Martin", "978"),
    ("986", "Wallis-et-Futuna", "986"), ("987", "Polynésie française", "987"), ("988", "Nouvelle-Calédonie", "988"),
]

# Poids approximatifs des régions dans le nombre d'accidents (données FICTIVES : ordre de grandeur seulement).
POIDS_REGIONS = {
    "11": 0.150, "84": 0.120, "93": 0.090, "76": 0.088, "75": 0.085, "32": 0.075, "44": 0.072,
    "52": 0.055, "28": 0.045, "53": 0.045, "24": 0.040, "27": 0.035, "94": 0.007,
    "01": 0.008, "02": 0.006, "03": 0.004, "04": 0.011, "06": 0.002,
    "975": 0.0006, "977": 0.0006, "978": 0.002, "986": 0.0008, "987": 0.005, "988": 0.007,
}

# Carte en tuiles : (colonne, ligne) de chaque région sur la grille.
TUILES_REGIONS = {
    "32": (2, 0), "28": (1, 1), "11": (2, 1), "44": (3, 1), "53": (0, 2), "52": (1, 2),
    "24": (2, 2), "27": (3, 2), "75": (1, 3), "84": (3, 3), "76": (2, 4), "93": (3, 4),
    "94": (4, 5), "01": (5, 0), "02": (5, 1), "03": (5, 2), "04": (5, 3), "06": (5, 4),
    "978": (6, 0), "977": (6, 1), "975": (6, 2), "988": (6, 3), "987": (6, 4), "986": (6, 5),
}

# Abréviations affichées sur les tuiles de la carte.
ABREVIATIONS_REGIONS = {
    "84": "ARA", "27": "BFC", "53": "BRE", "24": "CVL", "94": "COR", "44": "GES", "32": "HDF", "11": "IDF",
    "28": "NOR", "75": "NAQ", "76": "OCC", "52": "PDL", "93": "PAC", "01": "GUA", "02": "MAR", "03": "GUY",
    "04": "REU", "06": "MAY", "975": "SPM", "977": "STB", "978": "STM", "986": "WLF", "987": "PYF", "988": "NCL",
}
