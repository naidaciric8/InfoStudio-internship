// Backend: Hono na Node.js, port 3000. Frontend ga zove preko /api (vidi vite.config.ts).
// GET /api/provjera je samo provjera okruženja, a GET /api/kupci/:id primjer rute. Svoje rute dodaj pored njih.
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import type { PoolClient } from "pg";
import { pool, transakcija } from "./db";
import { readFileSync } from "node:fs";
import {
  DOZVOLJENI_PRELAZI,
  NarudzbaSema,
  PromjenaStatusaSema,
  type NarudzbaUlaz,
  type Status,
  type StavkaUlaz,
} from "../shared/narudzba";
import { KupacSema } from "../shared/kupac";
import { ProizvodSema } from "../shared/proizvod";
import { PERIOD_INTERVAL, PERIODI } from "../shared/analitika";
import { pitajAsistenta } from "./asistent";

const app = new Hono();

function opisGreske(e: unknown) {
  if (e instanceof AggregateError) return e.errors.map((x) => String(x?.message ?? x)).join("; ");
  return e instanceof Error ? e.message || e.name : String(e);
}

// Greške iz Zoda kao { "stavke.0.kolicina": "poruka" }: isti ključevi koje forma koristi u setError.
// Greška koja nije vezana za jedno polje (npr. .refine na cijelom objektu) ide pod "root".
function poljaIzZoda(greska: z.ZodError) {
  const polja: Record<string, string> = {};
  for (const issue of greska.issues) polja[issue.path.join(".") || "root"] ??= issue.message;
  return polja;
}

app.get("/api/provjera", async (c) => {
  if (!process.env.DATABASE_URL) {
    return c.json({ poruka: "Baza: nema DATABASE_URL. Kopiraj .env.example u .env.local." });
  }
  try {
    const r = await pool.query(`
      select (select count(*) from kupci)           as kupci,
             (select count(*) from proizvodi)       as proizvodi,
             (select count(*) from narudzbe)        as narudzbe,
             (select count(*) from stavke_narudzbe) as stavke_narudzbe`);
    const brojevi = Object.entries(r.rows[0]).map(([tabela, n]) => `${tabela} ${n}`);
    return c.json({ poruka: `Baza odgovara: ${brojevi.join(", ")}.` });
  } catch (e) {
    return c.json({ poruka: `Baza ne odgovara: ${opisGreske(e)}` });
  }
});

// Iznos jedne stavke: količina × cijena × (1 − rabat / 100), zaokružen na 2 decimale.
// Isti izraz koriste lista i detalji, pa se ukupni iznosi uvijek slažu.
const IZNOS_STAVKE = "round(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100), 2)";

// Primjer: jedan kupac po id-u. Neispravan zahtjev vraća 400 s porukom za svako polje.
// Vrijednost od korisnika ide u upit samo kao parametar ($1), nikad lijepljenjem u tekst upita.
// Ista provjera vrijedi za svaki id u adresi (kupac, narudžba...).
const IdParametri = z.object({
  id: z.coerce
    .number({ error: "Id mora biti broj." })
    .int({ error: "Id mora biti cijeli broj." })
    .positive({ error: "Id mora biti veći od nule." })
    .max(2147483647, { error: "Id je prevelik." }),
});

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
            n.datum, n.datum_isporuke, n.status, n.nacin_placanja, n.napomena, n.izmijenjena
     FROM narudzbe n
     JOIN kupci k ON k.id = n.kupac_id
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
      "UPDATE narudzbe SET kupac_id = $2, datum = $3, nacin_placanja = $4, napomena = $5, izmijenjena = now() WHERE id = $1 RETURNING id, broj, status",
      [id, narudzba.kupac_id, narudzba.datum, narudzba.nacin_placanja, narudzba.napomena || null],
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
const AktivanSema = z.object({ aktivan: z.boolean({ error: "Pošalji aktivan: true ili false." }) });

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




app.get("/api/analitika/narudzbe-koje-stoje", async (c) => {
  const upit = readFileSync("sql/narudzbe-koje-stoje.sql", "utf8");
  const rezultat = await pool.query(upit);
  return c.json(rezultat.rows);
});
// Analitika s filterom perioda: svaka ruta čita svoj SQL iz foldera sql/ i dobije period kao $1.
// Period stiže u adresi, npr. /api/analitika/top-kupci?period=3m. Bez njega vrijedi 12 mjeseci.
const PeriodUpit = z.object({
  period: z.enum(PERIODI, { error: "Period mora biti 30d, 3m, 12m ili sve." }).default("12m"),
});

function analitikaSPeriodom(adresa: string, sqlFajl: string) {
  app.get(adresa, async (c) => {
    const ulaz = PeriodUpit.safeParse({ period: c.req.query("period") });
    if (!ulaz.success) {
      return c.json({ poruka: "Neispravan period.", polja: poljaIzZoda(ulaz.error) }, 400);
    }
    const upit = readFileSync(sqlFajl, "utf8");
    // "3m" → '3 months' (vidi shared/analitika.ts). Vrijednost ide kao parametar $1, nikad direktno u SQL.
    const rezultat = await pool.query(upit, [PERIOD_INTERVAL[ulaz.data.period]]);
    return c.json(rezultat.rows);
  });
}

analitikaSPeriodom("/api/analitika/promet-po-mjesecima", "sql/promet-po-mjesecima.sql");
analitikaSPeriodom("/api/analitika/top-kupci", "sql/top-kupci.sql");
analitikaSPeriodom("/api/analitika/top-proizvodi", "sql/top-proizvodi.sql");
analitikaSPeriodom("/api/analitika/promet-po-vrsti-kupca", "sql/promet-po-vrsti-kupca.sql");
analitikaSPeriodom("/api/analitika/promet-po-kategoriji", "sql/promet-po-kategoriji.sql");
// KPI kartice: trend po mjesecima (sql/kpi.sql) i zbir za ovaj i prethodni period (sql/kpi-ukupno.sql).
analitikaSPeriodom("/api/analitika/kpi", "sql/kpi.sql");
analitikaSPeriodom("/api/analitika/kpi-ukupno", "sql/kpi-ukupno.sql");

// Faza 3: stvarna prodaja i prognoza po kategoriji, za grafik prognoze (sql/prognoza.sql).
// Ne zavisi od perioda: prognoza je uvijek za narednih 8 sedmica.
app.get("/api/analitika/prognoza", async (c) => {
  const upit = readFileSync("sql/prognoza.sql", "utf8");
  const rezultat = await pool.query(upit);
  return c.json(rezultat.rows);
});

// Faza 3: asistent. Prima pitanje, vraća odgovor i koje je alate pozvao.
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

// Narudžbe koje stoje su trenutno stanje, pa ne zavise od perioda.
// Neočekivana greška (npr. iz baze) vraća JSON s porukom, ne običan tekst "Internal Server Error".
app.onError((e, c) => {
  if (e instanceof HTTPException) return e.getResponse();
  console.error(e);
  return c.json({ poruka: `Greška na serveru: ${opisGreske(e)}` }, 500);
});

// Samo na ovom računaru (127.0.0.1), da backend nije otvoren na mreži.
serve({ fetch: app.fetch, port: 3000, hostname: "127.0.0.1" }, (info) => {
  console.log(`Backend radi na http://localhost:${info.port}`);
});
