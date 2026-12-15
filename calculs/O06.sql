-- O06 : Vitesse maximale autorisée
with f as (select vma from acc where {{filtre}})
select cast(vma as varchar) || ' km/h' as cat, count(*) as valeur, false as nd
from f where vma > 0 group by vma order by vma
