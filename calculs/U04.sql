-- U04 : Équipement de sécurité des personnes tuées
with f as (select * from usg where {{filtre}} and grav = 2)
select d.libelle as cat, count(*) as valeur, d.est_nd as nd
from f join dico d on d.col = 'secu' and d.code = cast(f.secu1 as varchar)
group by d.libelle, d.est_nd, d.ordre
order by d.est_nd, valeur desc
