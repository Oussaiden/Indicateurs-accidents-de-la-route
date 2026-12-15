-- V05 : Accidents impliquant un piéton
select count(*) as valeur from acc where {{filtre}} and pieton
