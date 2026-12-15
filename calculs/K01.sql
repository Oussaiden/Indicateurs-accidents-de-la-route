-- K01 : Conditions atmosphériques
with f as (select * from acc where {{filtre}})
select d.libelle as cat, count(*) as valeur, d.est_nd as nd
from f join dico d on d.col = 'atm' and d.code = cast(f.atm as varchar)
group by d.libelle, d.est_nd, d.ordre
order by d.est_nd, valeur desc
