// Testovi za pravila narudzbe (shared/narudzba.ts). Pokreće se sa: npm test
import { describe, expect, it } from "vitest";
import { DOZVOLJENI_PRELAZI, NarudzbaSema } from "./narudzba";

// Ispravna narudžba. Svaki test iz nje napravi jednu grešku i provjeri da je server odbija.
const ispravna = {
    kupac_id: 1,
    datum: "2025-06-15",
    nacin_placanja: "VIRMAN",
    stavke: [{ proizvod_id: 1, kolicina: 10, cijena_po_komadu: 1.2, rabat_posto: 5 }],
};

// Ista narudžba, ali s izmijenjenom prvom stavkom, npr. stavka({ kolicina: 0 }).
function stavka(izmjena: object) {
    return { ...ispravna, stavke: [{ ...ispravna.stavke[0], ...izmjena }] };
}

// Greške kao { "stavke.0.kolicina": "poruka" }, ili null ako je narudžba ispravna.
function greske(narudzba: unknown) {
    const rezultat = NarudzbaSema.safeParse(narudzba);
    if (rezultat.success) return null;
    return Object.fromEntries(rezultat.error.issues.map((g) => [g.path.join("."), g.message]));
}

describe("Pravila narudžbe", () => {
    it("prihvata ispravnu narudžbu", () => {
        expect(greske(ispravna)).toBeNull();
    });
    it("odbija narudžbu bez kupca", () => {
        expect(greske({ ...ispravna, kupac_id: undefined })?.["kupac_id"]).toBe("Izaberi kupca.");
    });
    it("odbija narudžbu bez stavki", () => {
        expect(greske({ ...ispravna, stavke: [] })?.["stavke"]).toBe("Dodaj bar jednu stavku.");
    });
    it("odbija količinu 0", () => {
        expect(greske(stavka({ kolicina: 0 }))?.["stavke.0.kolicina"]).toBe("Količina mora biti veća od nule.");
    });

    it("odbija količinu 1.5", () => {
        expect(greske(stavka({ kolicina: 1.5 }))?.["stavke.0.kolicina"]).toBe("Količina mora biti cijeli broj.");
    });

    it("odbija negativnu cijenu", () => {
        expect(greske(stavka({ cijena_po_komadu: -1 }))?.["stavke.0.cijena_po_komadu"]).toBe("Cijena ne može biti negativna.");
    });

    it("odbija rabat 120", () => {
        expect(greske(stavka({ rabat_posto: 120 }))?.["stavke.0.rabat_posto"]).toBe("Rabat mora biti od 0 do 100.");
    });

    it("odbija isti proizvod dvaput", () => {
        const duplo = { ...ispravna, stavke: [ispravna.stavke[0], ispravna.stavke[0]] };
        expect(greske(duplo)?.["stavke.1.proizvod_id"]).toBe("Ovaj proizvod je već u narudžbi.");
    });

    it("odbija datum koji ne postoji (30. februar)", () => {
        expect(greske({ ...ispravna, datum: "2025-02-30" })?.["datum"]).toBe("Datum nije ispravan.");
    });
});

describe("Prelazi statusa", () => {
    it("KREIRANA može u U_OBRADI ili OTKAZANA", () => {
        expect(DOZVOLJENI_PRELAZI.KREIRANA).toEqual(["U_OBRADI", "OTKAZANA"]);
    });

    it("isporučena se više ne može mijenjati", () => {
        expect(DOZVOLJENI_PRELAZI.ISPORUCENA).toEqual([]);
    });
});