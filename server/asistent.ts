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
Ako alati nemaju odgovor, reci da ne znaš. Ne izmišljaj brojeve.
Podaci su od januara 2024. do 31.12.2025. "Danas" je 31.12.2025.
Ljeto je od 1. juna do 31. avgusta. Iznosi su u KM.
Vrste kupaca: KAFIC, RESTORAN, PRODAVNICA, HOTEL, KANCELARIJA.`;

// Alat 1: najbolji kupci po prometu, uz neobavezne filtere.
// null znači "bez tog filtera", pa isti upit radi i za "svi kupci" i za "kafići u Mostaru ljeti 2025.".
const najboljiKupci = tool({
    description: "Najbolji kupci po prometu (KM), bez otkazanih narudžbi. Može se filtrirati po gradu, vrsti kupca i periodu.",
    inputSchema: z.object({
        grad: z.string().nullable().describe("Grad, npr. Mostar. null = svi gradovi."),
        vrsta: z.enum(["KAFIC", "RESTORAN", "PRODAVNICA", "HOTEL", "KANCELARIJA"]).nullable().describe("null = sve vrste."),
        od: z.string().nullable().describe("Početni datum, oblik GGGG-MM-DD. null = od početka."),
        do: z.string().nullable().describe("Krajnji datum, oblik GGGG-MM-DD. null = do kraja."),
        koliko: z.number().int().min(1).max(20).describe("Koliko kupaca vratiti, npr. 5."),
    }),
    execute: async ({ grad, vrsta, od, do: doDatuma, koliko }) => {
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
       group by k.id, k.naziv, k.grad, k.vrsta
       order by promet desc
       limit $5`,
            [grad, vrsta, od, doDatuma, koliko],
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


// Pita asistenta i vrati odgovor + koje je alate pozvao (da se vidi odakle mu podaci).
export async function pitajAsistenta(pitanje: string) {
    const rezultat = await generateText({
        model: google("gemini-3.5-flash-lite"),
        instructions: UPUTSTVO,
        prompt: pitanje,
        tools: { najboljiKupci, prognozaProdaje },
        // Najviše 5 koraka: model pozove alat, dobije podatke, pa napiše odgovor (može pozvati i više alata).
        stopWhen: isStepCount(5),
    });

    const alati = rezultat.steps.flatMap((korak) =>
        korak.toolCalls.map((poziv) => ({ naziv: poziv.toolName, ulaz: poziv.input })),
    );
    return { odgovor: rezultat.text, alati };
}