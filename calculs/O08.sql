-- Communes les plus touchées : 80 communes pour la France ou une région, toutes celles d'un département (jusqu'à 1000) ; le reste est regroupé.
with c as (
  select co.nom as commune, dr.nom || ' (' || co.dep || ')' as departement, count(*) as acc_n,
         sum(a.nb_tues) as tues, sum(a.nb_hosp) as hosp, sum(a.nb_legers) as leg
  from (select * from acc where {{filtre}}) a
  join communes co on co.code = a.com
  left join (select dep, nom from dep_region) dr on dr.dep = co.dep
  group by co.nom, dr.nom, co.dep),
top as (select * from c order by acc_n desc, commune limit {{limite_communes}}),
tot as (select count(*) as n, coalesce(sum(nb_tues), 0) as t, coalesce(sum(nb_hosp), 0) as h, coalesce(sum(nb_legers), 0) as l
        from acc where {{filtre}})
select "Commune", "Département", "Accidents", "Tués", "Blessés hospitalisés", "Blessés légers", _pied from (
  select commune as "Commune", departement as "Département", acc_n as "Accidents", tues as "Tués",
         hosp as "Blessés hospitalisés", leg as "Blessés légers", false as _pied, 0 as k from top
  union all
  select 'Autres communes', '', tot.n - coalesce((select sum(acc_n) from top), 0), tot.t - coalesce((select sum(tues) from top), 0),
         tot.h - coalesce((select sum(hosp) from top), 0), tot.l - coalesce((select sum(leg) from top), 0), true, 1 from tot)
order by k, "Accidents" desc, "Commune"
