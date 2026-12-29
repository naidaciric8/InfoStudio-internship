// Zaštita: bez prijave nema podataka. Izvrši se prije svake rute koja je ispod nje u index.ts.
import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { nadjiKorisnika } from "./sesije";
import type { Korisnik } from "../shared/prijava";

// Kaže TypeScriptu da rute preko c.get("korisnik") mogu saznati ko je prijavljen.
export type Okolina = { Variables: { korisnik: Korisnik } };

export const traziPrijavu = createMiddleware<Okolina>(async (c, next) => {
    const token = getCookie(c, "sesija");
    const korisnik = token ? await nadjiKorisnika(token) : null;
    if (!korisnik) return c.json({ poruka: "Prijavi se." }, 401);
    c.set("korisnik", korisnik);
    await next();
});