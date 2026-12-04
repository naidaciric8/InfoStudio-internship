-- Audit trail : kad je narudžba naknadno izmijenjena kroz formu.
-- null = nikad nije mijenjana. Ko je mijenjao dodaje se kad bude prijave korisnika.
alter table narudzbe
  add column if not exists izmijenjena timestamptz;