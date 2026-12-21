// Šifarnik kupaca: lista, detalji, njegove narudžbe, dodavanje, izmjena i aktiviranje/deaktiviranje.
import { Hono } from "hono";
import type { PoolClient } from "pg";
import { pool, transakcija } from "../db";
import { KupacSema } from "../../shared/kupac";
import { AktivanSema, IdParametri, IZNOS_STAVKE, poljaIzZoda } from "../pomocno";

// Mali Hono app samo za ove rute. U index.ts se spaja s glavnim (app.route).
const app = new Hono();

// Jedan kupac po id-u, za detalje kupca.
app.get("/api/kupci/:id", async (c) => {
  const ulaz = IdParametri.safeParse({ id: c.req.param("id") });
  if (!ulaz.success) {
    return c.json({ poruka: "Neispravan zahtjev.", polja: poljaIzZoda(ulaz.error) }, 400);
  }
  const r = await pool.query(
    "select id, sifra, naziv, vrsta, grad, email, kreiran, aktivan from kupci where id = $1",
    [ulaz.data.id],
  );
  if (r.rows.length === 0) return c.json({ poruka: "Kupac ne postoji." }, 404);
  return c.json(r.rows[0]);
});

// Sve narudžbe jednog kupca, za detalje kupca: najnovije prve, s iznosom (isti izraz kao u listi narudžbi).
app.get("/api/kupci/:id/narudzbe", async (c) => {
  const ulaz = IdParametri.safeParse({ id: c.req.param("id") });
  if (!ulaz.success) {
    return c.json({ poruka: "Neispravan zahtjev.", polja: poljaIzZoda(ulaz.error) }, 400);
  }
  const r = await pool.query(
    `SELECT n.id, n.broj, n.datum, n.status, coalesce(sum(${IZNOS_STAVKE}), 0) AS iznos
     FROM narudzbe n
     LEFT JOIN stavke_narudzbe s ON s.narudzba_id = n.id
     WHERE n.kupac_id = $1
     GROUP BY n.id
     ORDER BY n.datum DESC, n.id DESC`,
    [ulaz.data.id],
  );
  return c.json(r.rows);
});

// Svi kupci, za šifarnik i za izbor u formi. Uz svakog kupca i broj njegovih narudžbi.
app.get("/api/kupci", async (c) => {
  const rezultat = await pool.query(`
    SELECT k.id, k.sifra, k.naziv, k.vrsta, k.grad, k.email, k.kreiran, k.aktivan, 
           count(n.id)::int AS broj_narudzbi
    FROM kupci k
    LEFT JOIN narudzbe n ON n.kupac_id = k.id
    GROUP BY k.id
    ORDER BY k.naziv
  `);
  return c.json(rezultat.rows);
});

// Sljedeća šifra kupca: K0001, K0002... (K i četiri cifre, kao u početnim podacima).
// Isti princip kao broj narudžbe: najveća postojeća + 1, uz zaključavanje da dva nova kupca ne dobiju istu šifru.
async function sljedecaSifraKupca(client: PoolClient) {
  await client.query("SELECT pg_advisory_xact_lock(hashtext('sifra_kupca'))");
  const r = await client.query(
    "SELECT coalesce( max(substring(sifra from 2)::int), 0) + 1 AS sljedeci FROM kupci WHERE sifra ~ '^K[0-9]+$'",
  );
  return `K${String(r.rows[0].sljedeci).padStart(4, "0")}`;
}

// Novi kupac. Zod provjeri podatke, server da šifru, a "kupac od" je današnji datum. Novi kupac je aktivan.
app.post("/api/kupci", async (c) => {
  const tijelo = await c.req.json().catch(() => null);
  const ulaz = KupacSema.safeParse(tijelo);
  if (!ulaz.success) {
    return c.json({ poruka: "Kupac nije ispravan.", polja: poljaIzZoda(ulaz.error) }, 400);
  }
  const k = ulaz.data;

  const novi = await transakcija(async (client) => {
    const sifra = await sljedecaSifraKupca(client);
    const r = await client.query(
      `INSERT INTO kupci (sifra, naziv, vrsta, grad, email, kreiran)
       VALUES ($1, $2, $3, $4, $5, current_date) RETURNING id, sifra, naziv`,
      [sifra, k.naziv, k.vrsta, k.grad, k.email || null], // prazan email → null
    );
    return r.rows[0];
  });
  return c.json(novi, 201);
});

// Izmjena kupca: naziv, vrsta, grad i email. Šifra i "kupac od" se ne mijenjaju.
// Stare narudžbe pokazuju na kupca preko id-a, pa i one odmah pokazuju novi naziv.
app.put("/api/kupci/:id", async (c) => {
  const idUlaz = IdParametri.safeParse({ id: c.req.param("id") });
  if (!idUlaz.success) {
    return c.json({ poruka: "Neispravan zahtjev.", polja: poljaIzZoda(idUlaz.error) }, 400);
  }
  const tijelo = await c.req.json().catch(() => null);
  const ulaz = KupacSema.safeParse(tijelo);
  if (!ulaz.success) {
    return c.json({ poruka: "Kupac nije ispravan.", polja: poljaIzZoda(ulaz.error) }, 400);
  }
  const k = ulaz.data;

  const r = await pool.query(
    `UPDATE kupci SET naziv = $2, vrsta = $3, grad = $4, email = $5
     WHERE id = $1 RETURNING id, sifra, naziv`,
    [idUlaz.data.id, k.naziv, k.vrsta, k.grad, k.email || null],
  );
  if (r.rows.length === 0) return c.json({ poruka: "Kupac ne postoji." }, 404);
  return c.json(r.rows[0]);
});

// Deaktiviranje i ponovno aktiviranje kupca. Kupac se ne briše (podaci ostaju za historiju i analizu),
// ali se neaktivan kupac ne nudi u formi za novu narudžbu.
// PATCH (a ne PUT) jer se mijenja samo jedno polje kupca.

app.patch("/api/kupci/:id/aktivan", async (c) => {
  const idUlaz = IdParametri.safeParse({ id: c.req.param("id") });
  if (!idUlaz.success) {
    return c.json({ poruka: "Neispravan zahtjev.", polja: poljaIzZoda(idUlaz.error) }, 400);
  }
  const tijelo = await c.req.json().catch(() => null);
  const ulaz = AktivanSema.safeParse(tijelo);
  if (!ulaz.success) {
    return c.json({ poruka: "Neispravan zahtjev.", polja: poljaIzZoda(ulaz.error) }, 400);
  }

  const r = await pool.query(
    "UPDATE kupci SET aktivan = $2 WHERE id = $1 RETURNING id, sifra, naziv, aktivan",
    [idUlaz.data.id, ulaz.data.aktivan],
  );
  if (r.rows.length === 0) return c.json({ poruka: "Kupac ne postoji." }, 404);
  return c.json(r.rows[0]);
});

export default app;
