-- U02 : Part des femmes parmi les personnes tuées
select round(100.0 * count(*) filter (where sexe = 2) / nullif(count(*) filter (where sexe in (1, 2)), 0), 1) as valeur
from usg where {{filtre}} and grav = 2
