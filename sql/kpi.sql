-- KPI kartice, mali graf trenda: promet i broj narudžbi po mjesecima, u izabranom periodu.
-- "Danas" je 31.12.2025 (migracije/005-danas-analitike.sql), kao u ostalim upitima. Otkazane narudžbe ne ulaze.
-- $1 = period kao interval (npr. '3 months'), null = svi podaci.

with granica as (
  select danas from danas_analitike
),
-- Prvo iznos svake narudžbe, da se svaka narudžba broji jednom (a ne jednom po stavci).
iznosi as (
  select
    n.id,
    n.datum,
    sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)) as iznos
  from narudzbe n
  join stavke_narudzbe s on s.narudzba_id = n.id
  where n.status <> 'OTKAZANA'
  group by n.id
)
select
  to_char(i.datum, 'YYYY-MM') as mjesec,
  count(*)::int               as broj_narudzbi,
  round(sum(i.iznos), 2)      as promet
from iznosi i
cross join granica g
where ($1::interval is null or i.datum > g.danas - $1::interval)
  and i.datum <= g.danas -- narudžbe poslije "danas" (test narudžbe) ne ulaze
group by mjesec
order by mjesec;