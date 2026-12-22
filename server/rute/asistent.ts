// Ruta za asistenta (Faza 3): prima pitanje, vraća odgovor i koje je alate pozvao.
import { Hono } from "hono";
import { z } from "zod";
import { pitajAsistenta } from "../asistent";
import { poljaIzZoda } from "../pomocno";

// Mali Hono app samo za ovu rutu. U index.ts se spaja sa glavnim (app.route).
const app = new Hono();

// historija = prethodne poruke iz razgovora. Najviše zadnjih 10, da zahtjev ne bude prevelik.
const PitanjeSema = z.object({
    pitanje: z.string().trim().min(3, "Pitanje je prekratko.").max(500, "Pitanje je predugo."),
    historija: z
        .array(
            z.object({
                od: z.enum(["korisnik", "asistent"]),
                tekst: z.string().max(4000),
            }),
        )
        .max(10, "Historija može imati najviše 10 poruka.")
        .default([]),
});

app.post("/api/asistent", async (c) => {
    const ulaz = PitanjeSema.safeParse(await c.req.json().catch(() => ({})));
    if (!ulaz.success) {
        return c.json({ poruka: "Neispravno pitanje.", polja: poljaIzZoda(ulaz.error) }, 400);
    }
    return c.json(await pitajAsistenta(ulaz.data.pitanje, ulaz.data.historija));
});

export default app;