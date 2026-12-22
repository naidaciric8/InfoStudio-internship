// Faza 3: asistent koji odgovara na pitanja iz podataka (Vercel AI SDK + Gemini).
// Asistent NE piše SQL sam: dobije alate koji samo čitaju podatke, a model bira koji alat da pozove i s kojim ulazom.
// Ključ se čita iz .env.local (GOOGLE_GENERATIVE_AI_API_KEY) i koristi se samo ovdje, na serveru.
import { google } from "@ai-sdk/google";
import { generateText, isStepCount, tool } from "ai";
import { z } from "zod";
import { pool } from "./db";

// Šta asistent zna o aplikaciji i kako treba odgovarati.
const UPUTSTVO = `Ti si asistent u aplikaciji za distributera pića i grickalica u BiH.
Odgovaraš kratko, na bosanskom jeziku, samo na osnovu podataka koje dobiješ od alata.
Piši običan tekst, bez markdowna: bez zvjezdica (*, **) i bez #. Za listu koristi crticu (-) na početku reda.
Ako pitanje nije o kupcima, proizvodima, narudžbama ili prognozi, ljubazno reci da možeš odgovarati samo na pitanja o podacima iz aplikacije i daj jedan primjer pitanja.
Ako alati nemaju odgovor, reci da u podacima nema odgovora. Ne izmišljaj brojeve.
Podaci su od januara 2024. do 31.12.2025. "Danas" je 31.12.2025.
Ljeto je od 1. juna do 31. avgusta. Kad pitanje kaže "ljeti" bez godine, koristi mjeseci [6, 7, 8]. Iznosi su u KM.
Vrste kupaca: KAFIC, RESTORAN, PRODAVNICA, HOTEL, KANCELARIJA.
Ako se pitanje nastavlja na prethodno (npr. "a u Sarajevu?"), zadrži iste filtere kao u prethodnom pitanju i promijeni samo ono što je novo.`;

// Alat 1: najbolji kupci po prometu, uz neobavezne filtere.
// null znači "bez tog filtera", pa isti upit radi i za "svi kupci" i za "kafići u Mostaru ljeti 2025.".
const najboljiKupci = tool({
    description: "Najbolji kupci po prometu (KM), bez otkazanih narudžbi. Može se filtrirati po gradu, vrsti kupca i periodu.",
    inputSchema: z.object({
        grad: z.string().nullable().describe("Grad, npr. Mostar. null = svi gradovi."),
        vrsta: z.enum(["KAFIC", "RESTORAN", "PRODAVNICA", "HOTEL", "KANCELARIJA"]).nullable().describe("null = sve vrste."),
        od: z.string().nullable().describe("Početni datum, oblik GGGG-MM-DD. null = od početka."),
        do: z.string().nullable().describe("Krajnji datum, oblik GGGG-MM-DD. null = do kraja."),
        mjeseci: z
            .array(z.number().int().min(1).max(12))
            .nullable()
            .describe("Samo ovi mjeseci u svim godinama, npr. ljeto = [6, 7, 8]. null = svi mjeseci."),
        koliko: z.number().int().min(1).max(20).describe("Koliko kupaca vratiti, npr. 5."),
    }),
    execute: async ({ grad, vrsta, od, do: doDatuma, mjeseci, koliko }) => {
        const rezultat = await pool.query(
            `select k.naziv, k.grad, k.vrsta,
              count(distinct n.id)::int as broj_narudzbi,
              round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)), 2)::float8 as promet
       from kupci k
       join narudzbe n        on n.kupac_id = k.id
       join stavke_narudzbe s on s.narudzba_id = n.id
       where n.status <> 'OTKAZANA'
         and ($1::text is null or k.grad ilike $1)
         and ($2::text is null or k.vrsta = $2)
         and ($3::date is null or n.datum >= $3)
         and ($4::date is null or n.datum <= $4)
         and ($6::int[] is null or extract(month from n.datum)::int = any($6))
       group by k.id, k.naziv, k.grad, k.vrsta
       order by promet desc
       limit $5`,
            [grad, vrsta, od, doDatuma, koliko, mjeseci],
        );
        return rezultat.rows;
    },
});

// Alat 2: prognoza prodaje za narednih 8 sedmica (iz tabele prognoze, puni je prognoza/main.py).
const prognozaProdaje = tool({
    description:
        "Prognoza prodaje u komadima za narednih 8 sedmica, po kategoriji: srednja vrijednost i raspon p10–p90 (80 % šanse). Računa je model Chronos-2.",
    inputSchema: z.object({
        kategorija: z
            .enum(["Voda", "Sokovi", "Kafa i čaj", "Grickalice", "Slatkiši", "Ugostiteljski potrošni"])
            .nullable()
            .describe("null = sve kategorije."),
    }),
    execute: async ({ kategorija }) => {
        const rezultat = await pool.query(
            `select kat.naziv as kategorija, p.sedmica::text as sedmica,
              p.srednja::float8 as srednja, p.p10::float8 as p10, p.p90::float8 as p90
       from prognoze p
       join kategorije kat on kat.id = p.kategorija_id
       where $1::text is null or kat.naziv = $1
       order by kat.naziv, p.sedmica`,
            [kategorija],
        );
        return rezultat.rows;
    },
});


// Alat 3: najbolji proizvodi po prometu, uz neobavezne filtere (kao kod kupaca).
const najboljiProizvodi = tool({
    description:
        "Najprodavaniji proizvodi po prometu (KM) i prodanoj količini, bez otkazanih narudžbi. Može se filtrirati po kategoriji, gradu kupca, vrsti kupca, periodu i mjesecima.",
    inputSchema: z.object({
        kategorija: z
            .enum(["Voda", "Sokovi", "Kafa i čaj", "Grickalice", "Slatkiši", "Ugostiteljski potrošni"])
            .nullable()
            .describe("null = sve kategorije."),
        grad: z.string().nullable().describe("Grad kupca, npr. Sarajevo. null = svi gradovi."),
        vrsta: z.enum(["KAFIC", "RESTORAN", "PRODAVNICA", "HOTEL", "KANCELARIJA"]).nullable().describe("Vrsta kupca. null = sve vrste."),
        od: z.string().nullable().describe("Početni datum, oblik GGGG-MM-DD. null = od početka."),
        do: z.string().nullable().describe("Krajnji datum, oblik GGGG-MM-DD. null = do kraja."),
        mjeseci: z
            .array(z.number().int().min(1).max(12))
            .nullable()
            .describe("Samo ovi mjeseci u svim godinama, npr. zima = [12, 1, 2]. null = svi mjeseci."),
        koliko: z.number().int().min(1).max(20).describe("Koliko proizvoda vratiti, npr. 5."),
    }),
    execute: async ({ kategorija, grad, vrsta, od, do: doDatuma, mjeseci, koliko }) => {
        const rezultat = await pool.query(
            `select p.naziv, kat.naziv as kategorija,
              sum(s.kolicina)::int as kolicina,
              round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)), 2)::float8 as promet
       from proizvodi p
       join kategorije kat    on kat.id = p.kategorija_id
       join stavke_narudzbe s on s.proizvod_id = p.id
       join narudzbe n        on n.id = s.narudzba_id
       join kupci k           on k.id = n.kupac_id
       where n.status <> 'OTKAZANA'
         and ($1::text is null or kat.naziv = $1)
         and ($2::text is null or k.grad ilike $2)
         and ($3::text is null or k.vrsta = $3)
         and ($4::date is null or n.datum >= $4)
         and ($5::date is null or n.datum <= $5)
         and ($6::int[] is null or extract(month from n.datum)::int = any($6))
       group by p.id, p.naziv, kat.naziv
       order by promet desc
       limit $7`,
            [kategorija, grad, vrsta, od, doDatuma, mjeseci, koliko],
        );
        return rezultat.rows;
    },
});

// Alat 4: narudžbe koje predugo stoje (U_OBRADI ili POSLATA više od 7 dana). Isti upit kao na Analitici.
const narudzbeKojeStoje = tool({
    description:
        "Narudžbe koje stoje u statusu U_OBRADI ili POSLATA duže od 7 dana od datuma narudžbe: broj, kupac, datum, status i koliko dana čeka.",
    inputSchema: z.object({
        status: z.enum(["U_OBRADI", "POSLATA"]).nullable().describe("null = oba statusa."),
    }),
    execute: async ({ status }) => {
        const rezultat = await pool.query(
            `with granica as (select danas from danas_analitike)
       select n.broj, k.naziv as kupac, k.grad, n.datum::text as datum, n.status,
              (g.danas - n.datum)::int as dana_ceka
       from narudzbe n
       join kupci k on k.id = n.kupac_id
       cross join granica g
       where n.status in ('U_OBRADI', 'POSLATA')
         and ($1::text is null or n.status = $1)
         and g.danas - n.datum > 7
       order by dana_ceka desc`,
            [status],
        );
        return rezultat.rows;
    },
});

// Alat 5: promet i prodana količina po kategoriji i mjesecu, bez otkazanih narudžbi.
// Za pitanja kao "Kako se prodavala voda ljeti?" ili "Koja kategorija je najviše zaradila u decembru?".
const prometPoKategoriji = tool({
    description:
        "Promet (KM) i prodana količina po kategoriji proizvoda i mjesecu, bez otkazanih narudžbi. Može se filtrirati po kategoriji, periodu i mjesecima.",
    inputSchema: z.object({
        kategorija: z
            .enum(["Voda", "Sokovi", "Kafa i čaj", "Grickalice", "Slatkiši", "Ugostiteljski potrošni"])
            .nullable()
            .describe("null = sve kategorije."),
        od: z.string().nullable().describe("Početni datum, oblik GGGG-MM-DD. null = od početka."),
        do: z.string().nullable().describe("Krajnji datum, oblik GGGG-MM-DD. null = do kraja."),
        mjeseci: z
            .array(z.number().int().min(1).max(12))
            .nullable()
            .describe("Samo ovi mjeseci u svim godinama, npr. ljeto = [6, 7, 8]. null = svi mjeseci."),
    }),
    execute: async ({ kategorija, od, do: doDatuma, mjeseci }) => {
        const rezultat = await pool.query(
            `select kat.naziv as kategorija, to_char(n.datum, 'YYYY-MM') as mjesec,
              sum(s.kolicina)::int as kolicina,
              round(sum(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100)), 2)::float8 as promet
       from narudzbe n
       join stavke_narudzbe s on s.narudzba_id = n.id
       join proizvodi p       on p.id = s.proizvod_id
       join kategorije kat    on kat.id = p.kategorija_id
       where n.status <> 'OTKAZANA'
         and ($1::text is null or kat.naziv = $1)
         and ($2::date is null or n.datum >= $2)
         and ($3::date is null or n.datum <= $3)
         and ($4::int[] is null or extract(month from n.datum)::int = any($4))
       group by kat.naziv, mjesec
       order by mjesec, kat.naziv`,
            [kategorija, od, doDatuma, mjeseci],
        );
        return rezultat.rows;
    },
});

// Jedna prethodna poruka iz razgovora (šalje je ekran, da asistent zna šta je već pitano).
export type PrethodnaPoruka = { od: "korisnik" | "asistent"; tekst: string };

// Pita asistenta i vrati odgovor + koje je alate pozvao (da se vidi odakle mu podaci).
// historija = prethodne poruke, pa asistent razumije i pitanja kao "a u Sarajevu?".
export async function pitajAsistenta(pitanje: string, historija: PrethodnaPoruka[] = []) {
    const rezultat = await generateText({
        model: google("gemini-3.5-flash-lite"),
        instructions: UPUTSTVO,
        // Model dobije cijeli razgovor: prethodne poruke, pa novo pitanje na kraju.
        // "user" = korisnik, "assistant" = asistent (tako ih zove AI SDK).
        messages: [
            ...historija.map((p) => ({
                role: p.od === "korisnik" ? ("user" as const) : ("assistant" as const),
                content: p.tekst,
            })),
            { role: "user" as const, content: pitanje },
        ],
        tools: { najboljiKupci, najboljiProizvodi, narudzbeKojeStoje, prognozaProdaje, prometPoKategoriji },
        // Najviše 5 koraka: model pozove alat, dobije podatke, pa napiše odgovor (može pozvati i više alata).
        stopWhen: isStepCount(5),
    });

    const alati = rezultat.steps.flatMap((korak) =>
        korak.toolCalls.map((poziv) => ({ naziv: poziv.toolName, ulaz: poziv.input })),
    );
    return { odgovor: rezultat.text, alati };
}