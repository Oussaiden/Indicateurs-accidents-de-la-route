-- G05 : Tués pour 100 accidents
select round(100.0 * sum(nb_tues) / nullif(count(*), 0), 1) as valeur from acc where {{filtre}}
