-- Top 10 kupaca po prometu, bez otkazanih narudžbi. id treba za klik na kupca (otvara njegove detalje).
select
  k.id,
  k.naziv,
  k.vrsta,
  k.grad,
  count(distinct n.id) as broj_narudzbi,
  round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)), 2) as promet
from kupci k
join narudzbe n        on n.kupac_id = k.id
join stavke_narudzbe s on s.narudzba_id = n.id
where n.status <> 'OTKAZANA'
group by k.id, k.naziv, k.vrsta, k.grad
order by promet desc
limit 10;
