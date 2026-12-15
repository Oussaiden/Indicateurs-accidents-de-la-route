-- U01 : Âge des tués et des blessés hospitalisés
with f as (select age from usg where {{filtre}} and grav in (2, 3)),
t as (select case when age is null then null when age < 15 then '0-14 ans' when age < 25 then '15-24 ans'
                  when age < 35 then '25-34 ans' when age < 45 then '35-44 ans' when age < 55 then '45-54 ans'
                  when age < 65 then '55-64 ans' when age < 75 then '65-74 ans' else '75 ans et plus' end as tranche
      from f)
select coalesce(tranche, 'Non renseigné') as cat, count(*) as valeur, tranche is null as nd
from t group by tranche order by tranche is null, tranche
