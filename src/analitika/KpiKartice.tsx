// Red KPI kartica na vrhu analitike: zbir za izabrani period, promjena u odnosu na prethodni period
// iste dužine i trend po mjesecima. Podaci: /api/analitika/kpi-ukupno (sql/kpi-ukupno.sql),
// /api/analitika/kpi (sql/kpi.sql) i /api/analitika/narudzbe-koje-stoje.
import { useContext } from "react";
import { Alert, Grid } from "@mui/material";
import { formatKM } from "../format";
import type { Period } from "../../shared/analitika";
import StatKartica from "./StatKartica";
import { PeriodKontekst, useAnalitika } from "./useAnalitika";

// Jedan red iz sql/kpi.sql (za mali graf trenda)
type MjesecKpi = { mjesec: string; broj_narudzbi: number; promet: number };
// Jedini red iz sql/kpi-ukupno.sql. Prethodni promet je null kad prethodnog perioda nema (period "sve").
type UkupnoKpi = {
    broj_narudzbi: number;
    promet: number;
    prethodni_broj_narudzbi: number;
    prethodni_promet: number | null;
};
// Iz liste narudžbi koje stoje trebaju nam samo broj i najduže čekanje.
type NarudzbaKojaStoji = { id: number; dana_ceka: number };

// Sitni tekst ispod velikog broja: na koji se period broj odnosi.
const OPIS_PERIODA: Record<Period, string> = {
    "30d": "zadnjih 30 dana, u odnosu na prethodnih 30",
    "3m": "zadnja 3 mjeseca, u odnosu na prethodna 3",
    "12m": "zadnjih 12 mjeseci, u odnosu na prethodnih 12",
    sve: "svi podaci",
};

// Promjena u procentima, zaokružena na cijeli broj. Ako nema prethodnog perioda (ili je 0), nema ni promjene.
function promjena(sada: number, prije: number | null | undefined) {
    if (!prije) return null;
    return Math.round(((sada - prije) / prije) * 100);
}

// Prosječna vrijednost narudžbe: promet podijeljen brojem narudžbi.
function prosjek(promet: number | null | undefined, broj: number | undefined) {
    return promet && broj ? promet / broj : 0;
}

export default function KpiKartice() {
    const period = useContext(PeriodKontekst);
    const ukupno = useAnalitika<UkupnoKpi[]>("/api/analitika/kpi-ukupno");
    const kpi = useAnalitika<MjesecKpi[]>("/api/analitika/kpi");
    const stoje = useAnalitika<NarudzbaKojaStoji[]>("/api/analitika/narudzbe-koje-stoje");

    const u = ukupno.podaci?.[0]; // upit uvijek vrati tačno jedan red
    const mjeseci = kpi.podaci ?? [];
    const opis = OPIS_PERIODA[period];
    // null = još se učitava (siva traka); "—" = učitano, ali nema podataka.
    const prikazi = (tekst: string | undefined) => tekst ?? (ukupno.ucitava ? null : "—");

    if (ukupno.greska) return <Alert severity="error">Ključni brojevi se nisu učitali: {ukupno.greska}</Alert>;

    return (
        // Na mobitelu jedna kartica u redu, na tabletu dvije, na laptopu sve četiri.
        <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <StatKartica
                    naslov="Promet"
                    vrijednost={prikazi(u && formatKM(u.promet))}
                    opis={opis}
                    promjena={u ? promjena(u.promet, u.prethodni_promet) : null}
                    trend={mjeseci.map((m) => m.promet)}
                />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <StatKartica
                    naslov="Broj narudžbi"
                    vrijednost={prikazi(u && String(u.broj_narudzbi))}
                    opis={opis}
                    promjena={u ? promjena(u.broj_narudzbi, u.prethodni_broj_narudzbi) : null}
                    trend={mjeseci.map((m) => m.broj_narudzbi)}
                />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <StatKartica
                    naslov="Prosječna narudžba"
                    vrijednost={prikazi(u && formatKM(prosjek(u.promet, u.broj_narudzbi)))}
                    opis={opis}
                    promjena={
                        u
                            ? promjena(
                                prosjek(u.promet, u.broj_narudzbi),
                                prosjek(u.prethodni_promet, u.prethodni_broj_narudzbi),
                            )
                            : null
                    }
                    trend={mjeseci.map((m) => prosjek(m.promet, m.broj_narudzbi))}
                />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                {/* Ova kartica ne gleda period, nego trenutno stanje, pa nema promjenu ni trend. */}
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