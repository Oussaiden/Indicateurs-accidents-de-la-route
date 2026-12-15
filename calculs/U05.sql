-- U05 : Motif du déplacement des personnes tuées
with f as (select * from usg where {{filtre}} and grav = 2)
select d.libelle as cat, count(*) as valeur, d.est_nd as nd
from f join dico d on d.col = 'trajet' and d.code = cast(f.trajet as varchar)
group by d.libelle, d.est_nd, d.ordre
order by d.est_nd, valeur desc
