// Red KPI kartica na vrhu analitike: zadnji mjesec u podacima, promjena u odnosu na prethodni mjesec
// i trend za zadnjih 12 mjeseci. Podaci: /api/analitika/kpi (sql/kpi.sql) i /api/analitika/narudzbe-koje-stoje.
import { Alert, Grid } from "@mui/material";
import { formatKM } from "../format";
import StatKartica from "./StatKartica";
import { useAnalitika } from "./useAnalitika";

// Jedan red iz sql/kpi.sql
type MjesecKpi = { mjesec: string; broj_narudzbi: number; promet: number };
// Iz liste narudžbi koje stoje trebaju nam samo broj i najduže čekanje.
type NarudzbaKojaStoji = { id: number; dana_ceka: number };

const MJESECI = [
    "januar", "februar", "mart", "april", "maj", "juni",
    "juli", "august", "septembar", "oktobar", "novembar", "decembar",
];

// "2025-12" → "decembar 2025."
function nazivMjeseca(mjesec: string) {
    const [godina, broj] = mjesec.split("-");
    return `${MJESECI[Number(broj) - 1]} ${godina}.`;
}

// Promjena u procentima, zaokružena na cijeli broj. Ako nema prethodnog mjeseca (ili je 0), nema ni promjene.
function promjena(sada: number, prije: number | undefined) {
    if (!prije) return null;
    return Math.round(((sada - prije) / prije) * 100);
}

// Prosječna vrijednost narudžbe u jednom mjesecu.
function prosjek(m: MjesecKpi | undefined) {
    return m && m.broj_narudzbi > 0 ? m.promet / m.broj_narudzbi : 0;
}

export default function KpiKartice() {
    const kpi = useAnalitika<MjesecKpi[]>("/api/analitika/kpi");
    const stoje = useAnalitika<NarudzbaKojaStoji[]>("/api/analitika/narudzbe-koje-stoje");

    const mjeseci = kpi.podaci ?? [];
    const zadnji = mjeseci.at(-1); // zadnji mjesec u podacima
    const prethodni = mjeseci.at(-2); // mjesec prije njega
    const opis = zadnji ? `${nazivMjeseca(zadnji.mjesec)}, u odnosu na prethodni mjesec` : "";
    // null = još se učitava (siva traka); "—" = učitano, ali nema podataka.
    const prikazi = (tekst: string | undefined) => tekst ?? (kpi.ucitava ? null : "—");

    if (kpi.greska) return <Alert severity="error">Ključni brojevi se nisu učitali: {kpi.greska}</Alert>;

    return (
        // Na mobitelu jedna kartica u redu, na tabletu dvije, na laptopu sve četiri.
        <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <StatKartica
                    naslov="Promet"
                    vrijednost={prikazi(zadnji && formatKM(zadnji.promet))}
                    opis={opis}
                    promjena={zadnji ? promjena(zadnji.promet, prethodni?.promet) : null}
                    trend={mjeseci.map((m) => m.promet)}
                />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <StatKartica
                    naslov="Broj narudžbi"
                    vrijednost={prikazi(zadnji && String(zadnji.broj_narudzbi))}
                    opis={opis}
                    promjena={zadnji ? promjena(zadnji.broj_narudzbi, prethodni?.broj_narudzbi) : null}
                    trend={mjeseci.map((m) => m.broj_narudzbi)}
                />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <StatKartica
                    naslov="Prosječna narudžba"
                    vrijednost={prikazi(zadnji && formatKM(prosjek(zadnji)))}
                    opis={opis}
                    promjena={zadnji ? promjena(prosjek(zadnji), prosjek(prethodni)) : null}
                    trend={mjeseci.map((m) => prosjek(m))}
                />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                {/* Ova kartica ne gleda mjesec, nego trenutno stanje, pa nema promjenu ni trend. */}
                <StatKartica
                    naslov="Stoje duže od 7 dana"
                    vrijednost={stoje.podaci ? String(stoje.podaci.length) : stoje.ucitava ? null : "—"}
                    opis={
                        stoje.podaci && stoje.podaci.length > 0
                            ? `najduže čeka ${stoje.podaci[0].dana_ceka} dana`
                            : "nema zaboravljenih narudžbi"
                    }
                    upozorenje={(stoje.podaci?.length ?? 0) > 0}
                />
            </Grid>
        </Grid>
    );
}