-- KPI kartice, veliki brojevi: promet i broj narudžbi u izabranom periodu
-- i u prethodnom periodu iste dužine (za promjenu u procentima). Otkazane narudžbe ne ulaze.
-- Primjer za 3 mjeseca: ovaj period = zadnja 3 mjeseca do "danas", prethodni = 3 mjeseca prije toga.
-- $1 = period kao interval (npr. '3 months'), null = svi podaci (tada nema prethodnog perioda).

with granica as (
  select danas from danas_analitike
),
iznosi as (
  select
    n.id,
    n.datum,
    sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)) as iznos
  from narudzbe n
  join stavke_narudzbe s on s.narudzba_id = n.id
  where n.status <> 'OTKAZANA'
  group by n.id
),
-- Svaka narudžba dobije oznaku: 'ovaj' period, 'prethodni' period ili null (starija, ne broji se).
po_periodu as (
  select
    i.iznos,
    case
      when $1::interval is null or i.datum > g.danas - $1::interval then 'ovaj'
      when i.datum > g.danas - 2 * $1::interval then 'prethodni'
    end as period
  from iznosi i
  cross join granica g
  where i.datum <= g.danas -- narudžbe poslije "danas" (test narudžbe) ne ulaze
)
select
  count(*) filter (where period = 'ovaj')::int                     as broj_narudzbi,
  coalesce(round(sum(iznos) filter (where period = 'ovaj'), 2), 0) as promet,
  count(*) filter (where period = 'prethodni')::int                as prethodni_broj_narudzbi,
  round(sum(iznos) filter (where period = 'prethodni'), 2)         as prethodni_promet
from po_periodu;