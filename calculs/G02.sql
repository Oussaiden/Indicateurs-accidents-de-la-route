-- G02 : Personnes tuées
select coalesce(sum(nb_tues), 0) as valeur from acc where {{filtre}}
