// Lozinke: u bazu ide samo hash, nikad sama lozinka.
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

// Pravi zapis za bazu u obliku "so:hash".
export function hesirajLozinku(lozinka: string) {
    const so = randomBytes(16).toString("hex");
    const hash = scryptSync(lozinka, so, 64).toString("hex");
    return `${so}:${hash}`;
}

// Kod prijave: upisanu lozinku hešira s istom soli i poredi sa zapisom iz baze.
export function lozinkaJeTacna(lozinka: string, zapis: string) {
    const [so, hash] = zapis.split(":");
    const novi = scryptSync(lozinka, so, 64);
    return timingSafeEqual(novi, Buffer.from(hash, "hex"));
}