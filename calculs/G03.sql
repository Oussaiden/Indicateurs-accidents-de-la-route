-- G03 : Blessés hospitalisés
select coalesce(sum(nb_hosp), 0) as valeur from acc where {{filtre}}
