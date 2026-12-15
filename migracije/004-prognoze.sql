--Faza 3: prognoza prodaje po kategoriji i sedmici (puni je prognoza/main.py).
--Jedan red = jedna kategorija u budućoj sedmici.
--Sredja = najvjerovatnija količina, p10 i p90 = raspon u kojem je prava vrijednist u 80% slučajeva.
create table if not exists prognoze(
 kategorija_id integer not null references kategorije (id),
  sedmica       date    not null,
  srednja       numeric(10, 1) not null,
  p10           numeric(10, 1) not null,
  p90           numeric(10, 1) not null,
  napravljena   timestamptz    not null default now(),
  primary key (kategorija_id, sedmica)
);