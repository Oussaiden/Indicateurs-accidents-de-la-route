-- V03 : Accidents impliquant un deux-roues motorisé
select count(*) as valeur from acc where {{filtre}} and deux_roues
