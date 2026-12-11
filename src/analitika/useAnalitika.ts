// Zajedničko učitavanje za sve dijelove analitike: podaci, da li se učitava i greška.
// Izabrani period stiže preko konteksta (PeriodKontekst), pa ga svaki dio dobije bez dodatnih props.
import { createContext, useContext, useEffect, useState } from "react";
import { api, porukaGreske } from "../api";
import type { Period } from "../../shared/analitika";

// Kontekst = vrijednost koju stranica Analitika postavi jednom, a svi dijelovi ispod nje je mogu pročitati.
// "12m" vrijedi ako je niko ne postavi.
export const PeriodKontekst = createContext<Period>("12m");

export function useAnalitika<T>(putanja: string) {
    const period = useContext(PeriodKontekst);
    // Npr. "/api/analitika/top-kupci?period=3m". Kad se period promijeni, adresa je nova i podaci se učitaju ponovo.
    const adresa = `${putanja}?period=${period}`;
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