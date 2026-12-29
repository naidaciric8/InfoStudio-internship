// Sesije: ko je trenutno prijavljen. U kolačić ide token, a u bazu samo njegov hash.
import { createHash, randomBytes } from "node:crypto";
import { pool } from "./db";
import type { Korisnik } from "../shared/prijava";

export const TRAJANJE_SATI = 12;

function hashTokena(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

// Poslije uspješne prijave: napravi token i zapiše sesiju.
export async function napraviSesiju(korisnikId: number) {
  const token = randomBytes(32).toString("hex");
  await pool.query(
    "insert into sesije (token_hash, korisnik_id, istice) values ($1, $2, now() + make_interval(hours => $3))",
    [hashTokena(token), korisnikId, TRAJANJE_SATI],
  );
  return token;
}

// Čiji je ovo token? Vraća null ako sesija ne postoji ili je istekla.
export async function nadjiKorisnika(token: string): Promise<Korisnik | null> {
  const r = await pool.query<Korisnik>(
    `select k.id, k.ime, k.email
     from sesije s
     join korisnici k on k.id = s.korisnik_id
     where s.token_hash = $1 and s.istice > now()`,
    [hashTokena(token)],
  );
  return r.rows[0] ?? null;
}

// Odjava: obriše sesiju, pa token više ne vrijedi.
export async function obrisiSesiju(token: string) {
  await pool.query("delete from sesije where token_hash = $1", [hashTokena(token)]);
}
