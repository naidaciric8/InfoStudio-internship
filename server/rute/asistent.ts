// Ruta za asistenta (Faza 3): prima pitanje, vraća odgovor i koje je alate pozvao.
import { Hono } from "hono";
import { z } from "zod";
import { pitajAsistenta } from "../asistent";
import { poljaIzZoda } from "../pomocno";

// Mali Hono app samo za ovu rutu. U index.ts se spaja s glavnim (app.route).
const app = new Hono();

const PitanjeSema = z.object({
  pitanje: z.string().trim().min(3, "Pitanje je prekratko.").max(500, "Pitanje je predugo."),
});

app.post("/api/asistent", async (c) => {
  const ulaz = PitanjeSema.safeParse(await c.req.json().catch(() => ({})));
  if (!ulaz.success) {
    return c.json({ poruka: "Neispravno pitanje.", polja: poljaIzZoda(ulaz.error) }, 400);
  }
  return c.json(await pitajAsistenta(ulaz.data.pitanje));
});

export default app;
