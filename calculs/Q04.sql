-- Q04 : Accidents par heure et jour de la semaine
with f as (select jsem, heure from acc where {{filtre}} and heure is not null)
select dj.libelle as ligne, cast(h.heure as varchar) || ' h' as col, count(f.jsem) as valeur
from dico dj cross join range(24) h(heure)
left join f on f.jsem = cast(dj.code as integer) and f.heure = h.heure
where dj.col = 'jsem' group by dj.libelle, dj.ordre, h.heure order by dj.ordre, h.heure
