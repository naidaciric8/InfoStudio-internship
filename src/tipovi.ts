// Oblik podataka koje backend vraća. Isti nazivi polja kao u JSON-u sa servera.

// Statusi su definisani u shared/narudzba.ts (koristi ih i server), ovdje se samo prosljeđuju dalje.
import type { NacinPlacanja, Status } from "../shared/narudzba";
export { NACINI_PLACANJA, STATUSI, type NacinPlacanja, type Status } from "../shared/narudzba";
import type { VrstaKupca } from "../shared/kupac";
export { VRSTE_KUPCA, type VrstaKupca } from "../shared/kupac";

// Red u listi narudžbi (GET /api/narudzbe)
export type NarudzbaRed = {
  id: number;
  broj: string;
  kupac_id: number;
  kupac: string;
  datum: string; // "2025-12-31"
  status: Status;
  nacin_placanja: NacinPlacanja;
  iznos: number;
};

// Stavka u detaljima narudžbe
export type Stavka = {
  id: number;
  proizvod_id: number;
  sifra: string;
  proizvod: string;
  jedinica_mjere: string;
  kolicina: number;
  cijena_po_komadu: number;
  rabat_posto: number;
  iznos: number;
};

// Detalji narudžbe (GET /api/narudzbe/:id)
export type NarudzbaDetalji = {
  id: number;
  broj: string;
  kupac_id: number;
  kupac: string;
  kupac_grad: string;
  datum: string;
  datum_isporuke: string | null;
  status: Status;
  nacin_placanja: NacinPlacanja;
  napomena: string | null;
  izmijenjena: string | null; // kad je narudžba zadnji put izmijenjena kroz formu; null = nikad
  izmijenio: string | null; // ime korisnika koji ju je zadnji izmijenio.
  
  stavke: Stavka[];
  ukupno: number;
};


export type Kupac = { id: number; sifra: string; naziv: string; vrsta: string; grad: string; aktivan: boolean };
// Red u šifarniku kupaca (GET /api/kupci): kupac sa svim podacima i brojem njegovih narudžbi.
export type KupacRed = Kupac & {
  vrsta: VrstaKupca;
  email: string | null;
  kreiran: string; // "2023-03-28"
  aktivan: boolean; // false = deaktiviran: ne nudi se u formi, ali stare narudžbe ostaju
  broj_narudzbi: number;
};

// Red u šifarniku proizvoda (GET /api/proizvodi/svi): i neaktivni, s kategorijom i brojem stavki u narudžbama.
export type ProizvodRed = {
  id: number;
  sifra: string;
  naziv: string;
  kategorija_id: number;
  kategorija: string;
  jedinica_mjere: string;
  cijena: number;
  aktivan: boolean;
  broj_stavki: number;
};

// Kategorija proizvoda (GET /api/kategorije), za izbor u formi proizvoda.
export type Kategorija = { id: number; naziv: string };

export type Proizvod = {
  id: number;
  sifra: string;
  naziv: string;
  jedinica_mjere: string;
  cijena: number;
  kategorija: string;
};
