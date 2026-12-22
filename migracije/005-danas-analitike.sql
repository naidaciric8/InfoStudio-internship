-- "Danas" za analitiku: uvijek 31.12.2025, zadnji dan u podacima 
-- Test narudžbe unesene kroz aplikaciju imaju pravi današnji datum, pa ne smiju pomjeriti "danas".
-- Svi upiti za analitiku čitaju datum odavde, pa se mijenja samo na ovom mjestu.
create or replace view danas_analitike as
select date '2025-12-31' as danas;
