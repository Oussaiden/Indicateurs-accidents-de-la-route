-- Q02 : Évolution annuelle des personnes tuées
select cast(an as varchar) as x, sum(nb_tues) as y
from acc where {{filtre}} group by an order by an
