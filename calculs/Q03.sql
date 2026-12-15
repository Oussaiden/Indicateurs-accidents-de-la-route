-- Q03 : Accidents par jour de la semaine
with f as (select jsem from acc where {{filtre}})
select d.libelle as cat, count(f.jsem) as valeur, false as nd
from dico d left join f on f.jsem = cast(d.code as integer)
where d.col = 'jsem' group by d.libelle, d.ordre order by d.ordre
