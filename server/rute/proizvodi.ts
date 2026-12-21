// Šifarnik proizvoda: lista, detalji, dodavanje, izmjena i aktiviranje/deaktiviranje. I kategorije za formu.
import { Hono } from "hono";
import { pool } from "../db";
import { ProizvodSema } from "../../shared/proizvod";
import { AktivanSema, IdParametri, IZNOS_STAVKE, poljaIzZoda } from "../pomocno";

// Mali Hono app samo za ove rute. U index.ts se spaja s glavnim (app.route).
const app = new Hono();

// Aktivni proizvodi s trenutnom cijenom iz cjenovnika, za izbor stavki u formi.
app.get("/api/proizvodi", async (c) => {
  const rezultat = await pool.query(`
    SELECT p.id, p.sifra, p.naziv, p.jedinica_mjere, p.cijena, k.naziv AS kategorija
    FROM proizvodi p
    JOIN kategorije k ON k.id = p.kategorija_id
    WHERE p.aktivan
    ORDER BY k.naziv, p.naziv
  `);
  return c.json(rezultat.rows);
});

// Svi proizvodi, i neaktivni, za šifarnik proizvoda. Uz svaki i u koliko stavki narudžbi se pojavljuje.
// (Forma za narudžbu i dalje koristi GET /api/proizvodi iznad, koji vraća samo aktivne.)
app.get("/api/proizvodi/svi", async (c) => {
  const rezultat = await pool.query(`
    SELECT p.id, p.sifra, p.naziv, p.kategorija_id, k.naziv AS kategorija,
           p.jedinica_mjere, p.cijena, p.aktivan,
           count(s.id)::int AS broj_stavki
    FROM proizvodi p
    JOIN kategorije k ON k.id = p.kategorija_id
    LEFT JOIN stavke_narudzbe s ON s.proizvod_id = p.id
    GROUP BY p.id, k.naziv
    ORDER BY k.naziv, p.naziv
  `);
  return c.json(rezultat.rows);
});

// Jedan proizvod, za detalje proizvoda: isti podaci kao u šifarniku (GET /api/proizvodi/svi).
// VAŽNO: ova ruta mora biti ISPOD /api/proizvodi/svi. Inače bi "svi" bio shvaćen kao :id i server bi vratio 400.
app.get("/api/proizvodi/:id", async (c) => {
  const ulaz = IdParametri.safeParse({ id: c.req.param("id") });
  if (!ulaz.success) {
    return c.json({ poruka: "Neispravan zahtjev.", polja: poljaIzZoda(ulaz.error) }, 400);
  }
  const r = await pool.query(
    `SELECT p.id, p.sifra, p.naziv, p.kategorija_id, k.naziv AS kategorija,
            p.jedinica_mjere, p.cijena, p.aktivan,
            (SELECT count(*)::int FROM stavke_narudzbe s WHERE s.proizvod_id = p.id) AS broj_stavki
     FROM proizvodi p
     JOIN kategorije k ON k.id = p.kategorija_id
     WHERE p.id = $1`,
    [ulaz.data.id],
  );
  if (r.rows.length === 0) return c.json({ poruka: "Proizvod ne postoji." }, 404);
  return c.json(r.rows[0]);
});

// Sve stavke u kojima se proizvod pojavljuje, s podacima o narudžbi: najnovije prve.
app.get("/api/proizvodi/:id/narudzbe", async (c) => {
  const ulaz = IdParametri.safeParse({ id: c.req.param("id") });
  if (!ulaz.success) {
    return c.json({ poruka: "Neispravan zahtjev.", polja: poljaIzZoda(ulaz.error) }, 400);
  }
  const r = await pool.query(
    `SELECT s.id, n.id AS narudzba_id, n.broj, k.naziv AS kupac, n.datum, n.status,
            s.kolicina, s.cijena_po_komadu, s.rabat_posto, ${IZNOS_STAVKE} AS iznos
     FROM stavke_narudzbe s
     JOIN narudzbe n ON n.id = s.narudzba_id
     JOIN kupci k    ON k.id = n.kupac_id
     WHERE s.proizvod_id = $1
     ORDER BY n.datum DESC, n.id DESC`,
    [ulaz.data.id],
  );
  return c.json(r.rows);
});

// Sve kategorije, za izbor u formi proizvoda.
app.get("/api/kategorije", async (c) => {
  const rezultat = await pool.query("SELECT id, naziv FROM kategorije ORDER BY naziv");
  return c.json(rezultat.rows);
});

// Greška iz baze kao poruka uz polje u formi. 23505 = šifra već postoji (unique), 23503 = kategorija ne postoji.
// Vraća null za sve ostale greške, koje onda idu dalje kao obična greška servera.
function greskaProizvoda(e: unknown) {
  const kod = (e as { code?: string }).code;
  if (kod === "23505") return { sifra: "Proizvod s ovom šifrom već postoji." };
  if (kod === "23503") return { kategorija_id: "Ova kategorija ne postoji." };
  return null;
}

// Novi proizvod. Šifru upisuje korisnik (zavisi od kategorije: VOD-, SOK-...), a novi proizvod je aktivan.
app.post("/api/proizvodi", async (c) => {
  const tijelo = await c.req.json().catch(() => null);
  const ulaz = ProizvodSema.safeParse(tijelo);
  if (!ulaz.success) {
    return c.json({ poruka: "Proizvod nije ispravan.", polja: poljaIzZoda(ulaz.error) }, 400);
  }
  const p = ulaz.data;

  try {
    const r = await pool.query(
      `INSERT INTO proizvodi (sifra, naziv, kategorija_id, jedinica_mjere, cijena)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, sifra, naziv`,
      [p.sifra, p.naziv, p.kategorija_id, p.jedinica_mjere, p.cijena],
    );
    return c.json(r.rows[0], 201);
  } catch (e) {
    const polja = greskaProizvoda(e);
    if (polja) return c.json({ poruka: "Proizvod nije ispravan.", polja }, 400);
    throw e;
  }
});

// Izmjena proizvoda. Nova cijena važi samo za nove narudžbe: stare stavke čuvaju svoju cijenu_po_komadu.
app.put("/api/proizvodi/:id", async (c) => {
  const idUlaz = IdParametri.safeParse({ id: c.req.param("id") });
  if (!idUlaz.success) {
    return c.json({ poruka: "Neispravan zahtjev.", polja: poljaIzZoda(idUlaz.error) }, 400);
  }
  const tijelo = await c.req.json().catch(() => null);
  const ulaz = ProizvodSema.safeParse(tijelo);
  if (!ulaz.success) {
    return c.json({ poruka: "Proizvod nije ispravan.", polja: poljaIzZoda(ulaz.error) }, 400);
  }
  const p = ulaz.data;

  try {
    const r = await pool.query(
      `UPDATE proizvodi SET sifra = $2, naziv = $3, kategorija_id = $4, jedinica_mjere = $5, cijena = $6
       WHERE id = $1 RETURNING id, sifra, naziv`,
      [idUlaz.data.id, p.sifra, p.naziv, p.kategorija_id, p.jedinica_mjere, p.cijena],
    );
    if (r.rows.length === 0) return c.json({ poruka: "Proizvod ne postoji." }, 404);
    return c.json(r.rows[0]);
  } catch (e) {
    const polja = greskaProizvoda(e);
    if (polja) return c.json({ poruka: "Proizvod nije ispravan.", polja }, 400);
    throw e;
  }
});

// Deaktiviranje i ponovno aktiviranje proizvoda (ista AktivanSema kao za kupce).
// Neaktivan proizvod se ne nudi u formi za narudžbu (GET /api/proizvodi vraća samo aktivne).
app.patch("/api/proizvodi/:id/aktivan", async (c) => {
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
    "UPDATE proizvodi SET aktivan = $2 WHERE id = $1 RETURNING id, sifra, naziv, aktivan",
    [idUlaz.data.id, ulaz.data.aktivan],
  );
  if (r.rows.length === 0) return c.json({ poruka: "Proizvod ne postoji." }, 404);
  return c.json(r.rows[0]);
});

export default app;
