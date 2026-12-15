-- U03 : Gravité selon la catégorie d'usager
with f as (select catu, grav from usg where {{filtre}})
select dc.libelle as cat, dg.libelle as serie, count(f.catu) as valeur
from dico dc cross join dico dg
left join f on f.catu = cast(dc.code as integer) and f.grav = cast(dg.code as integer)
where dc.col = 'catu' and dg.col = 'grav'
group by dc.libelle, dg.libelle, dc.ordre, dg.ordre order by dc.ordre, dg.ordre
