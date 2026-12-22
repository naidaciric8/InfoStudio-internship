-- Faza 2: promet po kategoriji proizvoda, po mjesecima, bez otkazanih narudžbi.
-- Jedan red po mjesecu, a za svaku kategoriju posebna kolona.
with granica as (
  select danas from danas_analitike -- 31.12.2025 (migracije/005-danas-analitike.sql)
)
select
  to_char(n.datum, 'YYYY-MM') as mjesec,
  round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)) filter (where kat.naziv = 'Voda'), 2)                  as voda,
  round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)) filter (where kat.naziv = 'Sokovi'), 2)                as sokovi,
  round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)) filter (where kat.naziv = 'Kafa i čaj'), 2)            as kafa_caj,
  round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)) filter (where kat.naziv = 'Grickalice'), 2)            as grickalice,
  round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)) filter (where kat.naziv = 'Slatkiši'), 2)              as slatkisi,
  round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)) filter (where kat.naziv = 'Ugostiteljski potrošni'), 2) as potrosni
from narudzbe n
join stavke_narudzbe s on s.narudzba_id = n.id
join proizvodi p       on p.id = s.proizvod_id
join kategorije kat    on kat.id = p.kategorija_id
cross join granica g
where n.status <> 'OTKAZANA'
  and ($1::interval is null or n.datum > g.danas - $1::interval) -- samo izabrani period
  and n.datum <= g.danas -- narudžbe poslije "danas" (test narudžbe) ne ulaze
group by mjesec
order by mjesec;