-- Faza 2, korak 1: promet po mjesecima, bez otkazanih narudžbi.
-- Iznos stavke = količina × cijena po komadu × (1 − rabat / 100).

select
  to_char(n.datum, 'YYYY-MM') as mjesec,
  round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)), 2) as promet
from narudzbe n
join stavke_narudzbe s on s.narudzba_id = n.id
where n.status <> 'OTKAZANA'
group by mjesec
order by mjesec;
