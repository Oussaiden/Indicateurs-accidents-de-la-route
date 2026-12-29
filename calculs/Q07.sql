-- Q07 : Évolution annuelle du taux de mortalité routière
with t as (select an, sum(nb_tues) as n from acc where {{filtre}} group by an),
h as (select an, sum(habitants) as n from pop where {{filtre}} group by an)
select cast(h.an as varchar) as x, cast(100000.0 * coalesce(t.n, 0) / nullif(h.n, 0) as double) as y
from h left join t on t.an = h.an order by h.an
