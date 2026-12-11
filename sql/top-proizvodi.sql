-- Top 10 proizvoda po prometu, bez otkazanih narudžbi.
with granica as (
  select max(datum) as danas from narudzbe -- "danas" je zadnji datum u podacima
)
select
  p.naziv,
  kat.naziv as kategorija,
  sum(s.kolicina) as kolicina,
  round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)), 2) as promet
from proizvodi p
join kategorije kat    on kat.id = p.kategorija_id
join stavke_narudzbe s on s.proizvod_id = p.id
join narudzbe n        on n.id = s.narudzba_id
cross join granica g
where n.status <> 'OTKAZANA'
  and ($1::interval is null or n.datum > g.danas - $1::interval) -- samo izabrani period
group by p.id, p.naziv, kat.naziv
order by promet desc
limit 10;
