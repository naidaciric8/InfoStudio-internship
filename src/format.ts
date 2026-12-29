// Prikaz iznosa, datuma i statusa na jednom mjestu, da svuda izgledaju isto.
import type { ChipProps } from "@mui/material/Chip";
import type { NacinPlacanja, Status, VrstaKupca } from "./tipovi";

// 1234.5 → "1.234,50 KM"
// Formatiramo ručno: Chrome nema bosanska pravila za brojeve, pa bi Intl.NumberFormat("bs-BA")
// napisao "1,234.50". Ovako je zapis isti u svakom pregledniku.
export function formatKM(iznos: number) {
  const [cijeli, decimale] = Math.abs(iznos).toFixed(2).split(".");
  const sTackama = cijeli.replace(/\B(?=(\d{3})+(?!\d))/g, "."); // 1234567 → 1.234.567
  return `${iznos < 0 ? "−" : ""}${sTackama},${decimale} KM`;
}

// "2025-01" → "jan 2025": mjesec na osi grafikona, kraće i čitljivije
const MJESECI = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "avg", "sep", "okt", "nov", "dec"];
export function formatMjesec(mjesec: string) {
  const [godina, broj] = mjesec.split("-");
  return `${MJESECI[Number(broj) - 1]} ${godina}`;

}

// 35000 → "35.000": brojevi na osi grafikona, bez decimala i bez "KM".
export function formatBrojOsa(broj: number) {
  return Math.round(broj)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// "2025-12-31" → "31.12.2025."
export function formatDatum(datum: string | null | undefined) {
  if (!datum) return "—";
  const [godina, mjesec, dan] = datum.split("-");
  return `${dan}.${mjesec}.${godina}.`;
}

// Datum i vrijeme iz baze ("2026-12-04T13:05:00.000Z") po lokalnom vremenu → "04.12.2026. u 14:05"
export function formatDatumVrijeme(vrijeme: string) {
  const d = new Date(vrijeme);
  const dvije = (n: number) => String(n).padStart(2, "0");
  return `${dvije(d.getDate())}.${dvije(d.getMonth() + 1)}.${d.getFullYear()}. u ${dvije(d.getHours())}:${dvije(d.getMinutes())}`;
}

// Date → "utorak, 29. decembar" (ekran za prijavu i dobrodošlica). Nazive pišemo sami, jer Chrome nema bosanske.
export const DANI = ["nedjelja", "ponedjeljak", "utorak", "srijeda", "četvrtak", "petak", "subota"];
export const MJESECI_PUNI = [
  "januar", "februar", "mart", "april", "maj", "juni",
  "juli", "august", "septembar", "oktobar", "novembar", "decembar",
];
export function formatDan(d: Date) {
  return `${DANI[d.getDay()]}, ${d.getDate()}. ${MJESECI_PUNI[d.getMonth()]}`;
}

// Datum iz baze ("2025-12-31") kao Date u lokalnoj ponoći, za sortiranje i filter u Data Gridu.
export function uDate(datum: string) {
  return new Date(`${datum}T00:00:00`);
}

export const STATUS_NAZIV: Record<Status, string> = {
  KREIRANA: "Kreirana",
  U_OBRADI: "U obradi",
  POSLATA: "Poslata",
  ISPORUCENA: "Isporučena",
  OTKAZANA: "Otkazana",
};

export const STATUS_BOJA: Record<Status, ChipProps["color"]> = {
  KREIRANA: "info",
  U_OBRADI: "warning",
  POSLATA: "primary",
  ISPORUCENA: "success",
  OTKAZANA: "error",
};

// Način plaćanja za prikaz (u bazi je VIRMAN, na ekranu Virman).
export const NACIN_PLACANJA_NAZIV: Record<NacinPlacanja, string> = {
  GOTOVINA: "Gotovina",
  KARTICA: "Kartica",
  VIRMAN: "Virman",
};

// Vrsta kupca za prikaz (u bazi je KAFIC, na ekranu Kafić).
export const VRSTA_KUPCA_NAZIV: Record<VrstaKupca, string> = {
  KAFIC: "Kafić",
  RESTORAN: "Restoran",
  PRODAVNICA: "Prodavnica",
  HOTEL: "Hotel",
  KANCELARIJA: "Kancelarija",
};
