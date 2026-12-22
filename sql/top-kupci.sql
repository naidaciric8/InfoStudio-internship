-- Top 10 kupaca po prometu, bez otkazanih narudžbi, u izabranom periodu.
-- id treba za klik na kupca (otvara njegove detalje).
with granica as (
  select danas from danas_analitike -- 31.12.2025 (migracije/005-danas-analitike.sql)
)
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
cross join granica g
where n.status <> 'OTKAZANA'
  and ($1::interval is null or n.datum > g.danas - $1::interval) -- samo izabrani period
  and n.datum <= g.danas -- narudžbe poslije "danas" (test narudžbe) ne ulaze
group by k.id, k.naziv, k.vrsta, k.grad
order by promet desc
limit 10; 