-- Promet po mjesecima, bez otkazanih narudžbi, u izabranom periodu.
-- Iznos stavke = količina × cijena po komadu × (1 − rabat / 100).
-- $1 = period kao interval (npr. '3 months'), null = svi podaci.

with granica as (
  select max(datum) as danas from narudzbe -- "danas" je zadnji datum u podacima
)
select
  to_char(n.datum, 'YYYY-MM') as mjesec,
  round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)), 2) as promet
from narudzbe n
join stavke_narudzbe s on s.narudzba_id = n.id
cross join granica g
where n.status <> 'OTKAZANA'
  and ($1::interval is null or n.datum > g.danas - $1::interval) -- samo izabrani period
group by mjesec
order by mjesec;