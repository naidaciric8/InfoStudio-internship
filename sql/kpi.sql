-- KPI kartice na analitici: promet i broj narudžbi po mjesecima, za zadnjih 12 mjeseci podataka.
-- "Danas" je zadnji datum u podacima, kao u ostalim upitima. Otkazane narudžbe ne ulaze.
-- Frontend iz ovoga uzme zadnji mjesec (veliki broj), pretposljednji (promjena) i svih 12 (mali graf).

with granica as (
  select date_trunc('month', max(datum))::date as zadnji_mjesec from narudzbe
),
-- Prvo iznos svake narudžbe, da se svaka narudžba broji jednom (a ne jednom po stavci).
iznosi as (
  select
    n.id,
    n.datum,
    sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)) as iznos
  from narudzbe n
  join stavke_narudzbe s on s.narudzba_id = n.id
  where n.status <> 'OTKAZANA'
  group by n.id
)
select
  to_char(i.datum, 'YYYY-MM') as mjesec,
  count(*)::int               as broj_narudzbi,
  round(sum(i.iznos), 2)      as promet
from iznosi i
cross join granica g
where i.datum >= g.zadnji_mjesec - interval '11 months'
group by mjesec
order by mjesec;