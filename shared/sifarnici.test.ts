// Testovi za pravila kupca (shared/kupac.ts) i proizvoda (shared/proizvod.ts). Pokreće se sa: npm test
import { describe, expect, it } from "vitest";
import { KupacSema } from "./kupac";
import { ProizvodSema } from "./proizvod";

// Greške kao { polje: "poruka" }, ili null ako je sve ispravno. Radi za bilo koju Zod šemu.
function greske(sema: typeof KupacSema | typeof ProizvodSema, podaci: unknown) {
  const rezultat = sema.safeParse(podaci);
  if (rezultat.success) return null;
  return Object.fromEntries(rezultat.error.issues.map((g) => [g.path.join("."), g.message]));
}

describe("Pravila kupca", () => {
  const ispravan = { naziv: "Kafić Most", vrsta: "KAFIC", grad: "Mostar", email: "" };

  it("prihvata ispravnog kupca bez emaila", () => {
    expect(greske(KupacSema, ispravan)).toBeNull();
  });

  it("prihvata ispravan email", () => {
    expect(greske(KupacSema, { ...ispravan, email: "most@example.com" })).toBeNull();
  });

  it("odbija prazan naziv (i samo razmake)", () => {
    expect(greske(KupacSema, { ...ispravan, naziv: "   " })?.["naziv"]).toBe("Upiši naziv.");
  });

  it("odbija nepostojeću vrstu kupca", () => {
    expect(greske(KupacSema, { ...ispravan, vrsta: "BAR" })?.["vrsta"]).toBe("Izaberi vrstu kupca.");
  });

  it("odbija neispravan email", () => {
    expect(greske(KupacSema, { ...ispravan, email: "most@" })?.["email"]).toBe(
      "Upiši ispravan email (npr. kafic@example.com) ili ostavi prazno.",
    );
  });
});

describe("Pravila proizvoda", () => {
  const ispravan = { sifra: "VOD-007", naziv: "Voda 0,5 l", kategorija_id: 1, jedinica_mjere: "kom", cijena: 0.85 };

  it("prihvata ispravan proizvod", () => {
    expect(greske(ProizvodSema, ispravan)).toBeNull();
  });

  it("odbija šifru s malim slovima", () => {
    expect(greske(ProizvodSema, { ...ispravan, sifra: "vod-007" })?.["sifra"]).toBe(
      "Šifra smije imati velika slova, brojeve i crticu (npr. VOD-007).",
    );
  });

  it("odbija negativnu cijenu", () => {
    expect(greske(ProizvodSema, { ...ispravan, cijena: -1 })?.["cijena"]).toBe("Cijena ne može biti negativna.");
  });

  it("odbija cijenu s tri decimale", () => {
    expect(greske(ProizvodSema, { ...ispravan, cijena: 2.555 })?.["cijena"]).toBe(
      "Cijena može imati najviše dvije decimale.",
    );
  });

  it("odbija nepostojeću jedinicu mjere", () => {
    expect(greske(ProizvodSema, { ...ispravan, jedinica_mjere: "m" })?.["jedinica_mjere"]).toBe(
      "Izaberi jedinicu mjere.",
    );
  });
});