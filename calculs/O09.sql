-- Axes routiers (autoroutes A et routes nationales N) les plus touchés ; le reste est regroupé.
-- L'axe est extrait du champ « voie » (voir construction/vues.sql) ; les accidents sans numéro lisible sont comptés à part.
with t as (
  select axe, count(*) as n
  from acc where {{filtre}} and catr in (1, 2) and axe is not null group by 1),
top as (select axe, n from t order by n desc, axe limit 12),
sans as (select count(*) as n from acc where {{filtre}} and catr in (1, 2) and axe is null)
select cat, valeur from (
  select axe as cat, n as valeur, 0 as k from top
  union all
  select 'Autres autoroutes et nationales', (select coalesce(sum(n), 0) from t) - (select coalesce(sum(n), 0) from top), 1
  where (select coalesce(sum(n), 0) from t) - (select coalesce(sum(n), 0) from top) > 0
  union all
  select 'Numéro non renseigné', n, 2 from sans where n > 0)
order by k, valeur desc, cat
