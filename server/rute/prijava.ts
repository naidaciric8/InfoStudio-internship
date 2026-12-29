// Rute za prijavu: prijava, odjava i "ko sam ja".
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { pool } from "../db";
import { lozinkaJeTacna } from "../lozinka";
import { poljaIzZoda } from "../pomocno";
import { napraviSesiju, nadjiKorisnika, obrisiSesiju, TRAJANJE_SATI } from "../sesije";
import { PrijavaSema } from "../../shared/prijava";

const app = new Hono();

app.post("/api/prijava", async (c) => {
    // 1) Provjeri oblik podataka
    const ulaz = PrijavaSema.safeParse(await c.req.json().catch(() => null));
    if (!ulaz.success) {
        return c.json({ poruka: "Provjeri podatke.", polja: poljaIzZoda(ulaz.error) }, 400);
    }

    // 2) Nađi korisnika i provjeri lozinku
    const r = await pool.query("select id, ime, email, lozinka_hash from korisnici where email = $1", [ulaz.data.email]);
    const korisnik = r.rows[0];
    if (!korisnik || !lozinkaJeTacna(ulaz.data.lozinka, korisnik.lozinka_hash)) {
        return c.json({ poruka: "Pogrešan email ili lozinka." }, 401);
    }

    // 3) Napravi sesiju i pošalji token u kolačiću
    const token = await napraviSesiju(korisnik.id);
    setCookie(c, "sesija", token, { httpOnly: true, sameSite: "Lax", path: "/", maxAge: TRAJANJE_SATI * 60 * 60 });
    return c.json({ id: korisnik.id, ime: korisnik.ime, email: korisnik.email });
});

// Ko sam ja: frontend ovo pita kad se stranica otvori.
app.get("/api/ja", async (c) => {
    const token = getCookie(c, "sesija");
    const korisnik = token ? await nadjiKorisnika(token) : null;
    if (!korisnik) return c.json({ poruka: "Prijavi se." }, 401);
    return c.json(korisnik);
});

// Odjava: obriši sesiju u bazi i kolačić u browseru.
app.post("/api/odjava", async (c) => {
    const token = getCookie(c, "sesija");
    if (token) await obrisiSesiju(token);
    deleteCookie(c, "sesija", { path: "/" });
    return c.json({ poruka: "Uspješna odjava." });
});

export default app;