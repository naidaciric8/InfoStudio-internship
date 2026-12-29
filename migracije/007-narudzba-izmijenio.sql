-- Audit trail: ko je zadnji izmijenio narudžbu kroz formu.
-- null = nikad mijenjana, ili je mijenjana prije nego što je uvedena prijava.
alter table narudzbe
  add column if not exists izmijenio_id integer references korisnici (id);