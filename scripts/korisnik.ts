// Dodaje korisnika ili mu mijenja lozinku ako email već postoji.
// Pokretanje: node --env-file=.env.local --import tsx scripts/korisnik.ts
import { createInterface } from "node:readline/promises";
import { pool } from "../server/db";
import { hesirajLozinku } from "../server/lozinka";

// 1) Pitanja u terminalu
const unos = createInterface({ input: process.stdin, output: process.stdout });
const ime = (await unos.question("Ime: ")).trim();
const email = (await unos.question("Email: ")).trim().toLowerCase();
const lozinka = await unos.question("Lozinka (najmanje 8 znakova): ");
unos.close();

// 2) Provjera, pa upis u bazu
if (!ime || !email || lozinka.length < 8) {
    console.error("Upiši ime, email i lozinku od najmanje 8 znakova.");
} else {
    await pool.query(
        `insert into korisnici (ime, email, lozinka_hash) values ($1, $2, $3)
         on conflict (email) do update set ime = $1, lozinka_hash = $3`,
        [ime, email, hesirajLozinku(lozinka)],
    );
    console.log(`Korisnik ${email} je spremljen.`);
}
await pool.end();
