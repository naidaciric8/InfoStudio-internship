// Narudžbe (Faza 1): lista, detalji, nova, izmjena, brisanje i promjena statusa.
import { Hono } from "hono";
import type { PoolClient } from "pg";
import { pool, transakcija } from "../db";
import {
  DOZVOLJENI_PRELAZI,
  NarudzbaSema,
  PromjenaStatusaSema,
  type NarudzbaUlaz,
  type Status,
  type StavkaUlaz,
} from "../../shared/narudzba";
import { IdParametri, IZNOS_STAVKE, poljaIzZoda } from "../pomocno";
import type { Okolina } from "../zastita";

// Mali Hono app samo za ove rute. U index.ts se spaja s glavnim (app.route).
const app = new Hono<Okolina>();

// Sve narudžbe za listu: broj, kupac, datum, status i ukupan iznos.
// LEFT JOIN: narudžba bez stavki se i dalje vidi, s iznosom 0.
app.get("/api/narudzbe", async (c) => {
  const rezultat = await pool.query(`
    SELECT
      n.id,
      n.broj,
      n.kupac_id,
      k.naziv AS kupac,
      n.datum,
      n.status,
      n.nacin_placanja,
      coalesce(sum(${IZNOS_STAVKE}), 0) AS iznos
    FROM narudzbe n
    JOIN kupci k ON k.id = n.kupac_id
    LEFT JOIN stavke_narudzbe s ON s.narudzba_id = n.id
    GROUP BY n.id, k.naziv
    ORDER BY n.datum DESC, n.id DESC
  `);
  return c.json(rezultat.rows);
});

// Detalji jedne narudžbe: zaglavlje, stavke s iznosom i ukupan iznos.
app.get("/api/narudzbe/:id", async (c) => {
  const ulaz = IdParametri.safeParse({ id: c.req.param("id") });
  if (!ulaz.success) {
    return c.json({ poruka: "Neispravan zahtjev.", polja: poljaIzZoda(ulaz.error) }, 400);
  }
  const id = ulaz.data.id;

  const zaglavlje = await pool.query(
    `SELECT n.id, n.broj, n.kupac_id, k.naziv AS kupac, k.grad AS kupac_grad,
            n.datum, n.datum_isporuke, n.status, n.nacin_placanja, n.napomena, n.izmijenjena,
            ko.ime AS izmijenio
     FROM narudzbe n
     JOIN kupci k ON k.id = n.kupac_id
     LEFT JOIN korisnici ko ON ko.id = n.izmijenio_id
     WHERE n.id = $1`,
    [id],
  );
  if (zaglavlje.rows.length === 0) return c.json({ poruka: "Narudžba ne postoji." }, 404);

  const stavke = await pool.query(
    `SELECT s.id, s.proizvod_id, p.sifra, p.naziv AS proizvod, p.jedinica_mjere,
            s.kolicina, s.cijena_po_komadu, s.rabat_posto,
            ${IZNOS_STAVKE} AS iznos
     FROM stavke_narudzbe s
     JOIN proizvodi p ON p.id = s.proizvod_id
     WHERE s.narudzba_id = $1
     ORDER BY s.id`,
    [id],
  );

  // Ukupno sabiramo u centima (cijeli brojevi), da izbjegnemo greške zaokruživanja (0.1 + 0.2).
  const ukupnoCenti = stavke.rows.reduce((zbir, s) => zbir + Math.round(s.iznos * 100), 0);
  return c.json({ ...zaglavlje.rows[0], stavke: stavke.rows, ukupno: ukupnoCenti / 100 });
});

// Brisanje narudžbe. Smije se obrisati samo KREIRANA; stavke briše baza (on delete cascade).
app.delete("/api/narudzbe/:id", async (c) => {
  // 1. Provjeri id (isto kao u ruti iznad)
  const ulaz = IdParametri.safeParse({ id: c.req.param("id") });
  if (!ulaz.success) {
    return c.json({ poruka: "Neispravan zahtjev.", polja: poljaIzZoda(ulaz.error) }, 400);
  }
  const id = ulaz.data.id;

  // 2. Obriši SAMO ako je KREIRANA. RETURNING id vrati id obrisanog reda (ili ništa).
  //    Provjera i brisanje su u JEDNOM upitu, pa niko ne može promijeniti status između njih.
  const obrisano = await pool.query(
    "DELETE FROM narudzbe WHERE id = $1 AND status = 'KREIRANA' RETURNING id",
    [id],
  );
  if (obrisano.rows.length > 0) {
    return c.json({ poruka: "Narudžba je obrisana." });
  }

  // 3. Ništa nije obrisano. Zašto? Ili ne postoji, ili nije KREIRANA.
  const postoji = await pool.query("SELECT status FROM narudzbe WHERE id = $1", [id]);
  if (postoji.rows.length === 0) {
    return c.json({ poruka: "Narudžba ne postoji." }, 404);
  }
  return c.json({ poruka: "Može se obrisati samo narudžba u statusu KREIRANA." }, 400);
});

// Promjena statusa, samo po tabeli dozvoljenih prelaza (shared/narudzba.ts).
// Kad narudžba postane ISPORUCENA, upiše se i datum isporuke.
// PATCH (a ne PUT) jer se mijenja samo jedan dio narudžbe, status, a ne cijela narudžba.
app.patch("/api/narudzbe/:id/status", async (c) => {
  const idUlaz = IdParametri.safeParse({ id: c.req.param("id") });
  if (!idUlaz.success) {
    return c.json({ poruka: "Neispravan zahtjev.", polja: poljaIzZoda(idUlaz.error) }, 400);
  }
  const tijelo = await c.req.json().catch(() => null);
  const ulaz = PromjenaStatusaSema.safeParse(tijelo);
  if (!ulaz.success) {
    return c.json({ poruka: "Neispravan zahtjev.", polja: poljaIzZoda(ulaz.error) }, 400);
  }
  const id = idUlaz.data.id;
  const novi = ulaz.data.status;

  const rezultat = await transakcija(async (client) => {
    // FOR UPDATE zaključa ovaj red do kraja transakcije: dvije istovremene promjene ne mogu se ispreplesti.
    const r = await client.query<{ status: Status }>("SELECT status FROM narudzbe WHERE id = $1 FOR UPDATE", [id]);
    if (r.rows.length === 0) return { kod: 404 as const };

    const trenutni = r.rows[0].status;
    if (!DOZVOLJENI_PRELAZI[trenutni].includes(novi)) return { kod: 400 as const, trenutni };

    // greatest(...): datum isporuke ne smije biti prije datuma narudžbe (pravilo u bazi).
    // $2::varchar kaže bazi da je $2 tekst (isti parametar se koristi na dva mjesta, pa ga ne zna sama odrediti).
    const azurirano = await client.query(
      `UPDATE narudzbe
       SET status = $2::varchar,
           datum_isporuke = CASE WHEN $2::varchar = 'ISPORUCENA' THEN greatest(current_date, datum) ELSE datum_isporuke END
       WHERE id = $1
       RETURNING id, broj, status, datum_isporuke`,
      [id, novi],
    );
    return { kod: 200 as const, narudzba: azurirano.rows[0] };
  });

  if (rezultat.kod === 404) return c.json({ poruka: "Narudžba ne postoji." }, 404);
  if (rezultat.kod === 400) {
    const poruka = `Status se ne može promijeniti iz ${rezultat.trenutni} u ${novi}.`;
    return c.json({ poruka, polja: { status: poruka } }, 400);
  }
  return c.json(rezultat.narudzba);
});

// Nova narudžba. Redoslijed:
// 1. Zod provjeri oblik podataka (kupac, datum, stavke, količine, cijene, rabat, duplikati).
// 2. U transakciji: provjera u bazi da kupac postoji i da su proizvodi aktivni,
//    pa novi broj narudžbe i upis narudžbe i stavki. Ako bilo šta padne, ne upiše se ništa.
app.post("/api/narudzbe", async (c) => {
  const tijelo = await c.req.json().catch(() => null);
  const ulaz = NarudzbaSema.safeParse(tijelo);
  if (!ulaz.success) {
    return c.json({ poruka: "Narudžba nije ispravna.", polja: poljaIzZoda(ulaz.error) }, 400);
  }
  const narudzba = ulaz.data;

  const rezultat = await transakcija(async (client) => {
    const greske = await provjeriUBazi(client, narudzba);
    if (Object.keys(greske).length > 0) return { greske };

    const broj = await sljedeciBroj(client, narudzba.datum);
    const nova = await client.query(
      `INSERT INTO narudzbe (broj, kupac_id, datum, nacin_placanja, napomena, status)
       VALUES ($1, $2, $3, $4, $5, 'KREIRANA') RETURNING id, broj, status`,
      [broj, narudzba.kupac_id, narudzba.datum, narudzba.nacin_placanja, narudzba.napomena || null],
    );
    await upisiStavke(client, nova.rows[0].id, narudzba.stavke);
    return { narudzba: nova.rows[0] };
  });

  if ("greske" in rezultat) {
    return c.json({ poruka: "Narudžba nije ispravna.", polja: rezultat.greske }, 400);
  }
  return c.json(rezultat.narudzba, 201);
});

// Izmjena narudžbe (kupac, datum, stavke). Ista pravila kao za novu narudžbu (NarudzbaSema, provjeriUBazi).
// Smije se mijenjati samo KREIRANA narudžba. Broj se ne mijenja ni kad se promijeni datum.
// PUT (a ne PATCH) jer se šalje i zamjenjuje CIJELA narudžba: kupac, datum i sve stavke.
app.put("/api/narudzbe/:id", async (c) => {
  const idUlaz = IdParametri.safeParse({ id: c.req.param("id") });
  if (!idUlaz.success) {
    return c.json({ poruka: "Neispravan zahtjev.", polja: poljaIzZoda(idUlaz.error) }, 400);
  }
  const tijelo = await c.req.json().catch(() => null);
  const ulaz = NarudzbaSema.safeParse(tijelo);
  if (!ulaz.success) {
    return c.json({ poruka: "Narudžba nije ispravna.", polja: poljaIzZoda(ulaz.error) }, 400);
  }
  const id = idUlaz.data.id;
  const narudzba = ulaz.data;

  const rezultat = await transakcija(async (client) => {
    // FOR UPDATE: niko drugi ne može mijenjati ovu narudžbu (npr. status) dok traje izmjena.
    const r = await client.query<{ status: Status }>("SELECT status FROM narudzbe WHERE id = $1 FOR UPDATE", [id]);
    if (r.rows.length === 0) return { kod: 404 as const };
    if (r.rows[0].status !== "KREIRANA") return { kod: 400 as const };

    const greske = await provjeriUBazi(client, narudzba);
    if (Object.keys(greske).length > 0) return { kod: 422 as const, greske };

    const azurirana = await client.query(
      "UPDATE narudzbe SET kupac_id = $2, datum = $3, nacin_placanja = $4, napomena = $5, izmijenjena = now(), izmijenio_id = $6 WHERE id = $1 RETURNING id, broj, status",
      [id, narudzba.kupac_id, narudzba.datum, narudzba.nacin_placanja, narudzba.napomena || null, c.get("korisnik").id],
    );
    // Stavke: najjednostavnije je obrisati stare i upisati nove (sve je u istoj transakciji).
    await client.query("DELETE FROM stavke_narudzbe WHERE narudzba_id = $1", [id]);
    await upisiStavke(client, id, narudzba.stavke);
    return { kod: 200 as const, narudzba: azurirana.rows[0] };
  });

  if (rezultat.kod === 404) return c.json({ poruka: "Narudžba ne postoji." }, 404);
  if (rezultat.kod === 400) {
    return c.json({ poruka: "Mijenjati se može samo narudžba u statusu KREIRANA." }, 400);
  }
  if (rezultat.kod === 422) {
    return c.json({ poruka: "Narudžba nije ispravna.", polja: rezultat.greske }, 400);
  }
  return c.json(rezultat.narudzba);
});

// Provjere koje traže bazu: kupac postoji, svaki proizvod postoji i aktivan je.
// Vraća greške po poljima, u istom obliku kao poljaIzZoda, da ih forma prikaže uz pravo polje.
async function provjeriUBazi(client: PoolClient, narudzba: NarudzbaUlaz) {
  const greske: Record<string, string> = {};

  const kupac = await client.query<{ aktivan: boolean }>("SELECT aktivan FROM kupci WHERE id = $1", [narudzba.kupac_id]);
  if (kupac.rows.length === 0) greske.kupac_id = "Kupac ne postoji.";
  else if (!kupac.rows[0].aktivan) greske.kupac_id = "Kupac više nije aktivan.";

  // Jedan upit za sve proizvode: "= ANY($1)" znači "id je u ovoj listi".
  const ids = narudzba.stavke.map((s) => s.proizvod_id);
  const proizvodi = await client.query<{ id: number; naziv: string; aktivan: boolean }>(
    "SELECT id, naziv, aktivan FROM proizvodi WHERE id = ANY($1)",
    [ids],
  );
  const poId = new Map(proizvodi.rows.map((p) => [p.id, p]));
  narudzba.stavke.forEach((s, i) => {
    const p = poId.get(s.proizvod_id);
    if (!p) greske[`stavke.${i}.proizvod_id`] = "Proizvod ne postoji.";
    else if (!p.aktivan) greske[`stavke.${i}.proizvod_id`] = `Proizvod „${p.naziv}" više nije aktivan.`;
  });

  return greske;
}

// Sljedeći broj u godini iz datuma narudžbe: N-2025-00001, N-2025-00002...
// Zaključavanje (advisory lock) za tu godinu traje do kraja transakcije: ako dvoje snima u isto vrijeme,
// drugi čeka da prvi završi, pa ne mogu dobiti isti broj.
async function sljedeciBroj(client: PoolClient, datum: string) {
  const godina = Number(datum.slice(0, 4));
  await client.query("SELECT pg_advisory_xact_lock($1)", [godina]);
  const r = await client.query(
    "SELECT coalesce(max(substring(broj from 8)::int), 0) + 1 AS sljedeci FROM narudzbe WHERE broj LIKE $1",
    [`N-${godina}-%`],
  );
  return `N-${godina}-${String(r.rows[0].sljedeci).padStart(5, "0")}`;
}

async function upisiStavke(client: PoolClient, narudzbaId: number, stavke: StavkaUlaz[]) {
  for (const s of stavke) {
    await client.query(
      `INSERT INTO stavke_narudzbe (narudzba_id, proizvod_id, kolicina, cijena_po_komadu, rabat_posto)
       VALUES ($1, $2, $3, $4, $5)`,
      [narudzbaId, s.proizvod_id, s.kolicina, s.cijena_po_komadu, s.rabat_posto],
    );
  }
}

export default app;
