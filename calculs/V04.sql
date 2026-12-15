-- V04 : Accidents impliquant un vélo
select count(*) as valeur from acc where {{filtre}} and velo
