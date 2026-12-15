-- V06 : Accidents impliquant une trottinette ou un engin de déplacement personnel
select count(*) as valeur from acc where {{filtre}} and edp
