-- Faza 3: podaci za grafik prognoze, po kategoriji.
-- Stvarna prodaja za zadnjih 26 sedmica prije prognoze + prognoza iz tabele prognoze (puni je prognoza/main.py).
-- Stvarni redovi imaju "stvarno", a prognoza ima "srednja", "p10" i "p90". Ono što red nema je null.
with pocetak as (
  -- Prva sedmica prognoze; stvarnu prodaju uzimamo za 26 sedmica prije nje.
  select min(sedmica) as prva_prognoza from prognoze
),
sedmice as (
  select s::date as sedmica
  from pocetak, generate_series(prva_prognoza - interval '26 weeks', prva_prognoza - interval '1 week', interval '1 week') as s
),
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
select
  kat.naziv                     as kategorija,
  sed.sedmica::text             as sedmica,
  coalesce(pr.kolicina, 0)::int as stvarno,
  null::float8                  as srednja,
  null::float8                  as p10,
  null::float8                  as p90
from sedmice sed
cross join kategorije kat
left join prodaja pr on pr.sedmica = sed.sedmica and pr.kategorija_id = kat.id

union all

select
  kat.naziv,
  pg.sedmica::text,
  null,
  pg.srednja::float8,
  pg.p10::float8,
  pg.p90::float8
from prognoze pg
join kategorije kat on kat.id = pg.kategorija_id

order by kategorija, sedmica;
