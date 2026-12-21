// Zajedničke stvaro za sve rute: poruke o grerškama, provjera id-a u adresi i iznos stavke.
import { z } from "zod";

// Tekst greške za poruku korsiniku( i kad bazu vrati vviše grešaka odjednom ).
export function opisGreske(e: unknown) {
    if (e instanceof AggregateError) return e.errors.map((x) => String(x?.message ?? x)).join("; ");
    return e instanceof Error ? e.message || e.name : String(e);

}
// Pretvara greške iz Zoda u { polje: poruka }, da forma zna ispod kojeg polaj da prekriži poruku.
// Npr. { "stavke.0.kolicina": "Količina mora biti veća od 0 "}. Greška bez plaj ide pod "root".
export function poljaIzZoda(greska: z.ZodError) {
    const polja: Record<string, string> = {};
    for (const issue of greska.issues) polja[issue.path.join(".") || "root"] ??= issue.message;
    return polja;
}

// Iznod jedne stavke: količina × cijena × (1-rabat / 100), zaokruzen na 2 decimale.
// Osto izraz koriste lista i detalji, pa se ukupni iznosi uvijek slazu.
export const IZNOS_STAVKE = "round(s.kolicina * s.cijena_po_komadu * (1 - s.rabat_posto / 100), 2)";


// Provjera id-a ua dresi (kupac, narudžba, proizvod,...). Neispravan id vraća 400 s porukom.
// Vrijednost od korisnika ide u upit samo kao parametar ($1), nikad lijepljenjem u tekst upita.
export const IdParametri = z.object({
    id: z.coerce.number({ error: "Id mora biti broj." })
        .int({ error: "Id mora biti cijeli broj." })
        .positive({ error: "Id mora biti veći od nule." })
        .max(2147483647, { error: "Id je prevelik." }),
});


// Deaktiviranje i ponovo aktiviranje kupca ili proizvoda: šalje samo { aktivan: true/false}.
export const AktivanSema = z.object({ aktivan: z.boolean({ error: "Pošalji aktivan: true ili false." }) });
