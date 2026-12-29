-- G08 : Taux de mortalité, tués pour 100 000 habitants (sur plusieurs années : moyenne annuelle, tués cumulés ÷ habitants cumulés)
with t as (select coalesce(sum(nb_tues), 0) as n from acc where {{filtre}}),
h as (select sum(habitants) as n from pop where {{filtre}})
select cast(100000.0 * t.n / nullif(h.n, 0) as double) as valeur, t.n as effectif from t, h
