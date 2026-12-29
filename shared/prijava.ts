// Pravila za prijavu, zajednička za formu i server.
import { z } from "zod";

export const PrijavaSema = z.object(
    {
        email: z.string({ error: "Upiši email." }).trim().toLowerCase().min(1, { error: "Upiši email." }),
        lozinka: z
            .string({ error: "Upiši lozinku." })
            .min(1, { error: "Upiši lozinku." })
            .max(200, { error: "Lozinka je preduga." }),
    },
    { error: "Zahtjev mora biti JSON objekat s emailom i lozinkom." },
);
export type PrijavaUlaz = z.infer<typeof PrijavaSema>;
// Šta frontend smije znati o prijavljenom korisniku. Hash lozinke nikad ne šaljemo.
export type Korisnik = { id: number; ime: string; email: string };