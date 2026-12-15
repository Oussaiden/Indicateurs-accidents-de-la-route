-- V01 : Véhicules impliqués par catégorie
with f as (select * from veh where {{filtre}}),
g as (select d.libelle as cat, d.est_nd as nd, count(*) as valeur
      from f join dico d on d.col = 'catv' and d.code = cast(f.catv as varchar)
      group by d.libelle, d.est_nd),
r as (select cat, valeur, row_number() over (order by valeur desc) as rang from g where not nd)
select case when rang <= 10 then cat else 'Autres' end as cat, sum(valeur) as valeur, false as nd,
       case when min(rang) <= 10 then min(rang) else 11 end as ord
from r group by 1
union all
select 'Non renseigné', sum(valeur), true, 99 from g where nd group by 1
order by ord
