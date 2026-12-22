-- Promet po vrsti kupca, po mjesecima, bez otkazanih narudžbi.
-- Jedan red po mjesecu, a za svaku vrstu kupca posebna kolona (tako ga grafikon odmah razumije).
with granica as (
  select danas from danas_analitike -- 31.12.2025 (migracije/005-danas-analitike.sql)
)
select
  to_char(n.datum, 'YYYY-MM') as mjesec,
  round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)) filter (where k.vrsta = 'KAFIC'), 2)       as kafic,
  round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)) filter (where k.vrsta = 'RESTORAN'), 2)    as restoran,
  round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)) filter (where k.vrsta = 'PRODAVNICA'), 2)  as prodavnica,
  round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)) filter (where k.vrsta = 'HOTEL'), 2)       as hotel,
  round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)) filter (where k.vrsta = 'KANCELARIJA'), 2) as kancelarija
from narudzbe n
join kupci k           on k.id = n.kupac_id
join stavke_narudzbe s on s.narudzba_id = n.id
cross join granica g
where n.status <> 'OTKAZANA'
  and ($1::interval is null or n.datum > g.danas - $1::interval) -- samo izabrani period
  and n.datum <= g.danas -- narudžbe poslije "danas" (test narudžbe) ne ulaze
 
group by mjesec
order by mjesec;
