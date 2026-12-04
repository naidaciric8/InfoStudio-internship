// Pravila za proizvod, zajednička za frontend i backend (isti princip kao shared/kupac.ts).
import { z } from "zod";

// Jedinice mjere koje forma nudi. U početnim podacima su "kom" i "pak".
export const JEDINICE_MJERE = ["kom", "pak", "kg", "l"] as const;

// Šta se upisuje u formu. Aktivan se mijenja posebnim dugmetom, kao kod kupaca.
// Granice dužine su iste kao kolone u bazi: sifra varchar(15), naziv varchar(100), cijena numeric(12,2).
export const ProizvodSema = z.object(
  {
    sifra: z
      .string({ error: "Upiši šifru." })
      .trim()
      .min(1, { error: "Upiši šifru." })
      .max(15, { error: "Šifra može imati najviše 15 znakova." })
      .regex(/^[A-Z0-9-]+$/, { error: "Šifra smije imati velika slova, brojeve i crticu (npr. VOD-007)." }),
    naziv: z
      .string({ error: "Upiši naziv." })
      .trim()
      .min(1, { error: "Upiši naziv." })
      .max(100, { error: "Naziv može imati najviše 100 znakova." }),
    kategorija_id: z
      .number({ error: "Izaberi kategoriju." })
      .int({ error: "Izaberi kategoriju." })
      .positive({ error: "Izaberi kategoriju." }),
    jedinica_mjere: z.enum(JEDINICE_MJERE, { error: "Izaberi jedinicu mjere." }),
    cijena: z
      .number({ error: "Upiši cijenu." })
      .min(0, { error: "Cijena ne može biti negativna." })
      .max(1_000_000, { error: "Cijena je prevelika." })
      // U bazi su 2 decimale: 2,555 bi se tiho zaokružilo, pa ga radije odbijemo.
      .refine((c) => Math.abs(c * 100 - Math.round(c * 100)) < 1e-9, {
        error: "Cijena može imati najviše dvije decimale.",
      }),
  },
  { error: "Zahtjev mora biti JSON objekat s proizvodom." },
);
export type ProizvodUlaz = z.infer<typeof ProizvodSema>;