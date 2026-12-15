-- G01 : Accidents corporels
select count(*) as valeur from acc where {{filtre}}
