import { z } from "zod";
// Pravila za kupca, zajednička za frontend i backend (isti princip kao shared/narudzba.ts).
// Vrste kupaca su iste kao u bazi: check (vrsta in (...)) u data/schema.sql.
export const VRSTE_KUPCA = ["KAFIC", "RESTORAN", "PRODAVNICA", "HOTEL", "KANCELARIJA"] as const;
export type VrstaKupca = (typeof VRSTE_KUPCA)[number];
// Šta se upisuje u formu. Šifru i datum "kupac od" daje server, a aktivan se mijenja posebnim dugmetom.
// Granice dužine su iste kao kolone u bazi.
export const KupacSema = z.object(
    {
        naziv: z
            .string({ error: "Upiši naziv." })
            .trim()
            .min(1, { error: "Upiši naziv." })
            .max(100, { error: "Naziv može imati najviše 100 znakova." }),
        vrsta: z.enum(VRSTE_KUPCA, { error: "Izaberi vrstu kupca." }),
        grad: z
            .string({ error: "Upiši grad." })
            .trim()
            .min(1, { error: "Upiši grad." })
            .max(60, { error: "Grad može imati najviše 60 znakova." }),
        // Email nije obavezan: ili prazno, ili ispravna adresa. Prazno server upiše kao null.
        email: z.union(
            [z.literal(""), z.email({ error: "Upiši ispravan email (npr. kafic@example.com) ili ostavi prazno." }).max(120)],
            { error: "Upiši ispravan email (npr. kafic@example.com) ili ostavi prazno." },
        ),
    },
    { error: "Zahtjev mora biti JSON objekat s kupcem." },
);
export type KupacUlaz = z.infer<typeof KupacSema>;