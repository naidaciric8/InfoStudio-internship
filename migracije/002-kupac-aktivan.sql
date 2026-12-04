-- Kupci se ne brišu nego deaktiviraju : podaci ostaju za historiju i analizu.
-- Isto kao proizvodi. Postojeći kupci dobiju true, tj. svi su aktivni.
alter table kupci
  add column if not exists aktivan boolean not null default true;
