// Zajedničko učitavanje za sve dijelove analitike: podaci, da li se učitava i greška.
import { useEffect, useState } from "react";
import { api, porukaGreske } from "../api";

export function useAnalitika<T>(adresa: string) {
  const [podaci, setPodaci] = useState<T | null>(null);
  const [ucitava, setUcitava] = useState(true);
  const [greska, setGreska] = useState<string | null>(null);

  useEffect(() => {
    // Ako se adresa promijeni prije nego stigne odgovor (npr. brzo klikaš periode),
    // stari zahtjev se prekida da ne prepiše nove podatke.
    const kontroler = new AbortController();
    setUcitava(true);
    setGreska(null);
    api<T>(adresa, { signal: kontroler.signal })
      .then(setPodaci)
      .catch((e) => {
        if (!kontroler.signal.aborted) setGreska(porukaGreske(e));
      })
      .finally(() => {
        if (!kontroler.signal.aborted) setUcitava(false);
      });
    return () => kontroler.abort();
  }, [adresa]);

  return { podaci, ucitava, greska };
}

// Tekstovi koje grafovi sami prikazuju (inače su na engleskom).
export const TEKST_GRAFA = {
  loading: "Učitavanje…",
  noData: "Nema podataka za izabrani period.",
};