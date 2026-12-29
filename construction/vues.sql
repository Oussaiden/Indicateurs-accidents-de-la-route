-- Chargement des quatre fichiers et tables de travail.
-- {{dossier}} est remplacé par donnees/fictif (phase 1) ou donnees/officiel (phase 2).
-- Tout est lu en texte puis converti ici : une seule logique pour les données fictives et réelles.

create or replace table caract as
select {{cle_accident}} as num_acc,
       try_cast(an as integer) as an, try_cast(mois as integer) as mois, try_cast(jour as integer) as jour,
       try_cast(case when position(':' in hrmn) > 0 then split_part(hrmn, ':', 1)
                     else left(lpad(hrmn, 4, '0'), 2) end as integer) as heure,
       try_cast(lum as integer) as lum,
       case when length(trim(dep)) = 1 then '0' || trim(dep) else trim(dep) end as dep, com, try_cast(agg as integer) as agg,
       try_cast("int" as integer) as inter, try_cast(atm as integer) as atm, try_cast(col as integer) as col,
       try_cast(replace(lat, ',', '.') as double) as lat, try_cast(replace("long", ',', '.') as double) as lon
from read_csv('{{dossier}}/caracteristiques-*.csv', delim = ';', header = true, all_varchar = true, union_by_name = true);

-- Lieux : à partir de 2023, un accident peut avoir plusieurs lignes (une par voie concernée, par exemple à une
-- intersection). Pour garder un accident par ligne, on retient la PREMIÈRE ligne de l'accident dans le fichier.
create or replace table lieux as
select * exclude (ordre, rang) from (
  select *, row_number() over (partition by num_acc order by ordre) as rang from (
    select row_number() over () as ordre,
           Num_Acc as num_acc, try_cast(catr as integer) as catr, nullif(trim(voie), '') as voie,
           -- Axe numéroté : le champ « voie » est saisi librement (« 86 », « A13 », « AUTOROUTE A15 », « RN 104 », « N/A »).
           -- On en extrait le premier numéro, précédé de A (autoroute) ou N (nationale) selon la catégorie de route.
           case when try_cast(catr as integer) in (1, 2) and regexp_extract(voie, '(\d+)', 1) <> ''
                then (case when try_cast(catr as integer) = 1 then 'A' else 'N' end) || cast(cast(regexp_extract(voie, '(\d+)', 1) as integer) as varchar) end as axe,
           -- Point de repère (PR) et axe : autoroutes (A), nationales (N) et départementales (D). Le numéro de PR est celui du gestionnaire.
           try_cast(trim(pr) as integer) as pr, try_cast(trim(pr1) as integer) as pr1,
           case when try_cast(catr as integer) in (1, 2, 3) and regexp_extract(voie, '(\d+)', 1) <> ''
                then (case try_cast(catr as integer) when 1 then 'A' when 2 then 'N' else 'D' end) || cast(cast(regexp_extract(voie, '(\d+)', 1) as integer) as varchar) end as axe_pr,
           try_cast(circ as integer) as circ,
           try_cast(nbv as integer) as nbv, try_cast(vosp as integer) as vosp, try_cast(prof as integer) as prof,
           try_cast(plan as integer) as plan, try_cast(surf as integer) as surf, try_cast(infra as integer) as infra,
           try_cast(situ as integer) as situ, try_cast(vma as integer) as vma
    from read_csv('{{dossier}}/lieux-*.csv', delim = ';', header = true, all_varchar = true, union_by_name = true)))
where rang = 1;

create or replace table vehicules as
select Num_Acc as num_acc, id_vehicule, Num_Veh as num_veh, try_cast(senc as integer) as senc,
       try_cast(catv as integer) as catv, try_cast(obs as integer) as obs, try_cast(obsm as integer) as obsm,
       try_cast(choc as integer) as choc, try_cast(manv as integer) as manv, try_cast(motor as integer) as motor
from read_csv('{{dossier}}/vehicules-*.csv', delim = ';', header = true, all_varchar = true, union_by_name = true);

create or replace table usagers as
select Num_Acc as num_acc, id_usager, id_vehicule, Num_Veh as num_veh, try_cast(place as integer) as place,
       try_cast(catu as integer) as catu, try_cast(grav as integer) as grav, try_cast(sexe as integer) as sexe,
       try_cast(An_nais as integer) as an_nais, try_cast(trajet as integer) as trajet,
       try_cast(secu1 as integer) as secu1, try_cast(secu2 as integer) as secu2, try_cast(secu3 as integer) as secu3,
       try_cast(locp as integer) as locp, trim(actp) as actp, try_cast(etatp as integer) as etatp
from read_csv('{{dossier}}/usagers-*.csv', delim = ';', header = true, all_varchar = true, union_by_name = true);

-- Un accident par ligne, avec sa région et le décompte de ses usagers par gravité.
create or replace table acc as
with u as (
  select num_acc, count(*) as nb_usagers,
         count(*) filter (where grav = 2) as nb_tues, count(*) filter (where grav = 3) as nb_hosp,
         count(*) filter (where grav = 4) as nb_legers, count(*) filter (where grav = 1) as nb_indemnes,
         coalesce(bool_or(catu = 3), false) as pieton
  from usagers group by num_acc),
v as (
  select num_acc, count(*) as nb_veh,
         coalesce(bool_or(catv in (2, 30, 31, 32, 33, 34, 35, 36, 41, 42, 43)), false) as deux_roues,
         coalesce(bool_or(catv in (1, 80)), false) as velo,
         coalesce(bool_or(catv in (50, 60)), false) as edp
  from vehicules group by num_acc)
select c.num_acc, c.an, c.mois, c.jour, c.heure,
       try(isodow(make_date(c.an, c.mois, c.jour))) as jsem,
       c.lum, c.dep, c.com, r.region, c.agg, c.inter, c.atm, c.col, c.lat, c.lon,
       l.catr, l.voie, l.axe, l.pr, l.pr1, l.axe_pr, l.circ, l.surf, l.infra, l.situ, l.vma,
       coalesce(u.nb_usagers, 0) as nb_usagers, coalesce(u.nb_tues, 0) as nb_tues,
       coalesce(u.nb_hosp, 0) as nb_hosp, coalesce(u.nb_legers, 0) as nb_legers,
       coalesce(u.nb_indemnes, 0) as nb_indemnes, coalesce(u.pieton, false) as pieton,
       coalesce(v.nb_veh, 0) as nb_veh, coalesce(v.deux_roues, false) as deux_roues, coalesce(v.velo, false) as velo, coalesce(v.edp, false) as edp
from caract c
join lieux l on l.num_acc = c.num_acc
left join dep_region r on r.dep = c.dep
left join u on u.num_acc = c.num_acc
left join v on v.num_acc = c.num_acc;

-- Un usager par ligne, avec la catégorie de son véhicule et les champs de l'accident.
create or replace table usg as
select u.num_acc, u.id_usager, u.id_vehicule, u.place, u.catu, u.grav, u.sexe, u.an_nais, u.trajet,
       u.secu1, u.secu2, u.secu3, u.locp, u.actp, u.etatp, v.catv,
       a.an, a.mois, a.heure, a.jsem, a.region, a.dep, a.agg, a.lum, a.catr, a.vma,
       case when u.an_nais is null then null else a.an - u.an_nais end as age
from usagers u
join acc a on a.num_acc = u.num_acc
left join vehicules v on v.num_acc = u.num_acc and v.id_vehicule = u.id_vehicule;

-- Un véhicule par ligne, avec les champs de l'accident.
create or replace table veh as
select v.num_acc, v.id_vehicule, v.catv, v.obs, v.obsm, v.choc, v.manv, v.motor,
       a.an, a.mois, a.region, a.dep, a.agg, a.lum, a.catr, a.vma
from vehicules v join acc a on a.num_acc = v.num_acc;

-- Population municipale par commune, pour les années présentes dans les accidents. Une année plus récente que la dernière
-- population publiée reprend cette dernière. « popcom » garde toutes les communes ; « pop » écarte Paris, Lyon et
-- Marseille, déjà comptées par leurs arrondissements : ses sommes donnent la population d'un territoire.
create or replace table popcom as
select y.an, p.code as com, c.dep, r.region, p.habitants, p.estime
from (select distinct an from acc where an is not null) y
join population p on p.annee = greatest(least(y.an, (select max(annee) from population)), (select min(annee) from population))
left join communes c on c.code = p.code
left join dep_region r on r.dep = c.dep;

create or replace table pop as select * from popcom where com not in ('75056', '69123', '13055');
