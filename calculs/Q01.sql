-- Q01 : Accidents par mois
with f as (select mois from acc where {{filtre}})
select d.libelle as x, count(f.mois) as y
from dico d left join f on f.mois = cast(d.code as integer)
where d.col = 'mois' group by d.libelle, d.ordre order by d.ordre
