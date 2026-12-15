-- Q05 : Luminosité au moment de l'accident
with f as (select * from acc where {{filtre}})
select d.libelle as cat, count(*) as valeur, d.est_nd as nd
from f join dico d on d.col = 'lum' and d.code = cast(f.lum as varchar)
group by d.libelle, d.est_nd, d.ordre
order by d.est_nd, d.ordre
