-- C04 : Point de choc initial
with f as (select * from veh where {{filtre}})
select d.libelle as cat, count(*) as valeur, d.est_nd as nd
from f join dico d on d.col = 'choc' and d.code = cast(f.choc as varchar)
where d.code <> '0' group by d.libelle, d.est_nd order by d.est_nd, valeur desc
