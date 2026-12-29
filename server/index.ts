// Backend: Hono na Node.js, port 3000. Frontend ga zove preko /api (vidi vite.config.ts).
// Rute su po temama u folderu server/rute, a ovdje se samo spajaju u jedan server.
// GET /api/provjera je provjera okruženja: da li server vidi bazu i koliko redova ima u tabelama.
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { pool } from "./db";
import { opisGreske } from "./pomocno";
import narudzbeRute from "./rute/narudzbe";
import kupciRute from "./rute/kupci";
import proizvodiRute from "./rute/proizvodi";
import analitikaRute from "./rute/analitika";
import asistentRute from "./rute/asistent";
import prijavaRute from "./rute/prijava";
import { traziPrijavu } from "./zastita";

const app = new Hono();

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

// Rute su podijeljene po fajlovima u server/rute. Ovdje se spajaju u jedan server.
app.route("/", prijavaRute);
app.use("/api/*", traziPrijavu);
app.route("/", narudzbeRute);
app.route("/", kupciRute);
app.route("/", proizvodiRute);
app.route("/", analitikaRute);
app.route("/", asistentRute);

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
