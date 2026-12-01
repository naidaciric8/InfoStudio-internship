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
where n.status in ('U_OBRADI', 'POSLATA')
  and g.danas - n.datum > 7
order by dana_ceka desc;
