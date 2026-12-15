-- O03 : Gravité selon la localisation
with f as (select agg, grav from usg where {{filtre}})
select da.libelle as cat, dg.libelle as serie, count(f.agg) as valeur
from dico da cross join dico dg
left join f on f.agg = cast(da.code as integer) and f.grav = cast(dg.code as integer)
where da.col = 'agg' and dg.col = 'grav'
group by da.libelle, dg.libelle, da.ordre, dg.ordre order by da.ordre, dg.ordre
