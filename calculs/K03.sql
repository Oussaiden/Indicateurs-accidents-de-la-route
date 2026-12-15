-- K03 : Aménagement et infrastructure
with f as (select * from acc where {{filtre}} and infra <> 0)
select d.libelle as cat, count(*) as valeur, d.est_nd as nd
from f join dico d on d.col = 'infra' and d.code = cast(f.infra as varchar)
group by d.libelle, d.est_nd, d.ordre
order by d.est_nd, valeur desc
