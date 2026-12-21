// Analitika (Faza 2 i prognoza iz Faze 3): svaka ruta čita svoj SQL iz foldera sql/.
import { readFileSync } from "node:fs";
import { Hono } from "hono";
import { z } from "zod";
import { pool } from "../db";
import { PERIOD_INTERVAL, PERIODI } from "../../shared/analitika";
import { poljaIzZoda } from "../pomocno";

// Mali Hono app samo za ove rute. U index.ts se spaja s glavnim (app.route).
const app = new Hono();

// Narudžbe koje stoje su trenutno stanje, pa ne zavise od perioda.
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

export default app;
