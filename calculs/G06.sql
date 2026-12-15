-- G06 : Part des accidents mortels
select round(100.0 * count(*) filter (where nb_tues > 0) / nullif(count(*), 0), 1) as valeur from acc where {{filtre}}
