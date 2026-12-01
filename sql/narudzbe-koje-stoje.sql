-- Faza 2, korak 4: narudžbe koje stoje u U_OBRADI ili POSLATA više od 7 dana od datuma narudžbe.
-- "Danas" je zadnji datum u podacima (pravilo iz zadatka), isto kao u sql/prvi-upit.sql.
-- Datum minus datum u PostgreSQL-u daje broj dana između njih.

with granica as (
  select max(datum) as danas from narudzbe
)
select
  n.id,
  n.broj,
  k.naziv            as kupac,
  n.datum,
  n.status,
  g.danas - n.datum  as dana_ceka
from narudzbe n
join kupci k on k.id = n.kupac_id
cross join granica g
where n.status in (___, ___)
  and g.danas - n.datum > ___
order by ___ desc;
