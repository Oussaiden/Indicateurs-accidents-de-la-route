-- G07 : De l'implication au décès
with f as (select grav from usg where {{filtre}})
select 'Usagers impliqués' as cat, count(*) as valeur, 1 as ord from f
union all select 'Victimes (non indemnes)', count(*) filter (where grav in (2, 3, 4)), 2 from f
union all select 'Hospitalisés ou tués', count(*) filter (where grav in (2, 3)), 3 from f
union all select 'Tués', count(*) filter (where grav = 2), 4 from f
order by ord
