-- Faza 3: prodane količine po sedmici i kategoriji, za prognozu (prognoza/main.py).
-- Svaka kategorija ima SVAKU sedmicu od prve do zadnje narudžbe. Sedmica bez prodaje ima 0,
-- jer model za prognozu traži niz bez rupa. Otkazane narudžbe ne ulaze.

with granica as (
  select
    date_trunc('week', min(datum))::date as prva,
    (date_trunc('week', max(datum) + interval '1 day') - interval '1 week')::date as zadnja -- zadnja CIJELA sedmica
  from narudzbe
),
-- Sve sedmice od prve do zadnje (ponedjeljak svake sedmice), i one bez ijedne narudžbe.
sedmice as (
  select s::date as sedmica
  from granica g, generate_series(g.prva, g.zadnja, interval '1 week') as s
),
-- Stvarna prodaja: koliko je komada svake kategorije prodano u kojoj sedmici.
prodaja as (
  select
    date_trunc('week', n.datum)::date as sedmica,
    p.kategorija_id,
    sum(s.kolicina) as kolicina
  from narudzbe n
  join stavke_narudzbe s on s.narudzba_id = n.id
  join proizvodi p       on p.id = s.proizvod_id
  where n.status <> 'OTKAZANA'
  group by 1, 2
)
-- Svaka sedmica × svaka kategorija; gdje nema prodaje, coalesce stavi 0.
select
  kat.naziv                          as kategorija,
  sed.sedmica,
  coalesce(pr.kolicina, 0)::int      as kolicina
from sedmice sed
cross join kategorije kat
left join prodaja pr on pr.sedmica = sed.sedmica and pr.kategorija_id = kat.id
order by kat.naziv, sed.sedmica;