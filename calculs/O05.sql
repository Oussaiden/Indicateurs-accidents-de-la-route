-- O05 : Personnes tuées par catégorie de route
with f as (select catr, nb_tues from acc where {{filtre}})
select d.libelle as cat, coalesce(sum(f.nb_tues), 0) as valeur, false as nd
from dico d join f on cast(f.catr as varchar) = d.code
where d.col = 'catr' group by d.libelle order by valeur desc
