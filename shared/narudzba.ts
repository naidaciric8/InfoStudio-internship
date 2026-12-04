// Pravila za narudžbu, zajednička za frontend i backend.
// Forma (React Hook Form) i server (Hono) koriste ISTU Zod šemu, pa poruke i pravila ne mogu da se razilaze.
// Server ipak uvijek provjerava sam: ono što pošalje forma ili fetch iz konzole za njega je isto nepouzdano.
// Ono što se ne može provjeriti bez baze (da li proizvod postoji i da li je aktivan) provjerava samo server.
import { z } from "zod";

// Gornje granice štite kolone u bazi: integer ide do ~2,1 milijardu, numeric(12,2) do 9.999.999.999,99.
const MAX_KOLICINA = 1_000_000;
const MAX_CIJENA = 1_000_000;

// Načini plaćanja (kolona nacin_placanja iz migracije migracije/001-nacin-placanja.sql).
// Forma iz ovoga pravi izbor, a server sve ostalo odbija.
export const NACINI_PLACANJA = ["GOTOVINA", "KARTICA", "VIRMAN"] as const;
export type NacinPlacanja = (typeof NACINI_PLACANJA)[number];

export const StavkaSema = z.object({
  proizvod_id: z
    .number({ error: "Izaberi proizvod." })
    .int({ error: "Izaberi proizvod." })
    .positive({ error: "Izaberi proizvod." }),
  kolicina: z
    .number({ error: "Upiši količinu." })
    .int({ error: "Količina mora biti cijeli broj." })
    .positive({ error: "Količina mora biti veća od nule." })
    .max(MAX_KOLICINA, { error: "Količina je prevelika." }),
  cijena_po_komadu: z
    .number({ error: "Upiši cijenu." })
    .min(0, { error: "Cijena ne može biti negativna." })
    .max(MAX_CIJENA, { error: "Cijena je prevelika." }),
  rabat_posto: z
    .number({ error: "Upiši rabat (0 ako ga nema)." })
    .min(0, { error: "Rabat mora biti od 0 do 100." })
    .max(100, { error: "Rabat mora biti od 0 do 100." }),
});

export const NarudzbaSema = z
  .object({
    kupac_id: z
      .number({ error: "Izaberi kupca." })
      .int({ error: "Izaberi kupca." })
      .positive({ error: "Izaberi kupca." }),
    datum: z
      .string({ error: "Upiši datum." })
      .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Upiši datum." })
      .refine(postojiDatum, { error: "Datum nije ispravan." }),
    nacin_placanja: z.enum(NACINI_PLACANJA, { error: "Izaberi način plaćanja." }),
    stavke: z.array(StavkaSema, { error: "Dodaj bar jednu stavku." }).min(1, { error: "Dodaj bar jednu stavku." }),
    // Napomena za dostavu ili naplatu (npr. "Ulaz iz dvorišta."). Nije obavezna; prazna se u bazu upiše kao null.
    napomena: z.string().trim().max(255, { error: "Napomena može imati najviše 255 znakova." }).optional(),
  }, { error: "Zahtjev mora biti JSON objekat s narudžbom." })
  // Isti proizvod smije biti samo jednom. Greška ide na drugo (ponovljeno) pojavljivanje.
  .superRefine((narudzba, ctx) => {
    const vidjeni = new Set<number>();
    narudzba.stavke.forEach((stavka, i) => {
      if (vidjeni.has(stavka.proizvod_id)) {
        ctx.addIssue({
          code: "custom",
          path: ["stavke", i, "proizvod_id"],
          message: "Ovaj proizvod je već u narudžbi.",
        });
      }
      vidjeni.add(stavka.proizvod_id);
    });
  });

export type NarudzbaUlaz = z.infer<typeof NarudzbaSema>;

// Statusi narudžbe i dozvoljeni prelazi (tabela iz zadatka).
// Frontend iz ovoga pravi padajuću listu, a server po tome odbija nedozvoljen prelaz.
export const STATUSI = ["KREIRANA", "U_OBRADI", "POSLATA", "ISPORUCENA", "OTKAZANA"] as const;
export type Status = (typeof STATUSI)[number];

export const DOZVOLJENI_PRELAZI: Record<Status, Status[]> = {
  KREIRANA: ["U_OBRADI", "OTKAZANA"],
  U_OBRADI: ["POSLATA", "OTKAZANA"],
  POSLATA: ["ISPORUCENA"],
  ISPORUCENA: [], // kraj
  OTKAZANA: [], // kraj
};

// Tijelo zahtjeva za promjenu statusa: { "status": "U_OBRADI" }
export const PromjenaStatusaSema = z.object({
  status: z.enum(STATUSI, { error: "Izaberi ispravan status." }),
}, { error: "Zahtjev mora biti JSON objekat sa statusom." });
export type StavkaUlaz = z.infer<typeof StavkaSema>;

// "2025-02-30" ima ispravan oblik, ali takav dan ne postoji. Godina je ograničena jer broj narudžbe ima 4 cifre godine.
function postojiDatum(tekst: string) {
  const [g, m, d] = tekst.split("-").map(Number);
  const datum = new Date(Date.UTC(g, m - 1, d));
  return (
    g >= 2000 && g <= 2100 && datum.getUTCFullYear() === g && datum.getUTCMonth() === m - 1 && datum.getUTCDate() === d
  );
}

// Iznos stavke, isto pravilo kao u SQL-u na serveru: količina × cijena × (1 − rabat / 100), na 2 decimale.
export function iznosStavke(s: { kolicina: number; cijena_po_komadu: number; rabat_posto: number }) {
  const iznos = s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100);
  return Number.isFinite(iznos) ? Math.round(iznos * 100) / 100 : 0;
}
