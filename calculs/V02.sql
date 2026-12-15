-- V02 : Personnes tuées par catégorie de véhicule
with f as (select case when u.catu = 3 then 'Piéton' else d.libelle end as cat
             from usg u left join dico d on d.col = 'catv' and d.code = cast(u.catv as varchar)
             where {{filtre}} and u.grav = 2)
select cat, count(*) as valeur, false as nd from f group by cat order by valeur desc limit 10
