-- Faza 2, korak 3a: promet po vrsti kupca, po mjesecima, bez otkazanih narudžbi.
-- Jedan red po mjesecu, a za svaku vrstu kupca posebna kolona (tako ga grafikon odmah razumije).
-- filter (where ...) znači: u ovaj zbir uzmi samo redove koji ispunjavaju uslov.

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
where n.status <> 'OTKAZANA'
group by mjesec
order by mjesec;
