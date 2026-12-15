-- G04 : Blessés légers
select coalesce(sum(nb_legers), 0) as valeur from acc where {{filtre}}
