-- O11 : accidents le long d'un axe routier, par tranche de {{pas_m}} m.
-- Position = numéro de point de repère (PR) + distance au PR en mètres (pr1). Quand la distance est absente ou invalide
-- (environ 2 %), l'accident est placé au PR lui-même.
-- France et régions : autoroutes seulement (leur numérotation de PR se suit d'un bout à l'autre).
-- Département : autoroutes, nationales et départementales (le PR redémarre à chaque département).
with base as (
  select axe_pr as axe,
         (pr * 1000 + coalesce(case when pr1 between 0 and 999 then pr1 end, 0)) // {{pas_m}} as pos,
         count(*) as n, coalesce(sum(nb_tues), 0) as t, mode(com) as com
  from acc
  where {{filtre}} and axe_pr is not null and pr between 0 and 999 and catr in ({{catr_axes}})
  group by 1, 2),
top as (select axe, sum(n) as tn from base group by axe order by tn desc, axe limit {{limite_axes}})
-- commune : la plus fréquente parmi les accidents de la tranche
select b.axe, b.pos, b.n, b.t, coalesce(co.nom, '') as commune
from base b join top using (axe) left join communes co on co.code = b.com order by b.axe, b.pos
