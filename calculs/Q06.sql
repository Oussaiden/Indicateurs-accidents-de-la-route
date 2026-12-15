-- Q06 : Accidents par mois selon la localisation
with f as (select mois, agg, count(*) as n from acc where {{filtre}} group by mois, agg)
select dm.libelle as x, da.libelle as serie, coalesce(f.n, 0) as y
from dico dm cross join dico da
left join f on f.mois = cast(dm.code as integer) and f.agg = cast(da.code as integer)
where dm.col = 'mois' and da.col = 'agg' order by da.ordre, dm.ordre
