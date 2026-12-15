-- O02 : Accidents par région
with f as (select region from acc where {{filtre}})
select d.libelle as cat, count(f.region) as valeur, false as nd
from dico d left join f on f.region = d.code
where d.col = 'region' group by d.libelle order by valeur desc
