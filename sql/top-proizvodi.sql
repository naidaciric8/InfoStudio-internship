-- Faza 2, korak 2b: top 10 proizvoda po prometu (svi podaci), bez otkazanih narudžbi.

select
  p.naziv,
  kat.naziv as kategorija,
  sum(s.kolicina) as kolicina,
  round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)), 2) as promet
from proizvodi p
join kategorije kat    on kat.id = p.kategorija_id
join stavke_narudzbe s on s.proizvod_id = p.id
join narudzbe n        on n.id = s.narudzba_id
where n.status <> 'OTKAZANA'
group by p.id, p.naziv, kat.naziv
order by promet desc
limit 10;
