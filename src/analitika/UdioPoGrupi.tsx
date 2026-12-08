// Faza 2: donut chart s udjelom svake grupe u ukupnom prometu, npr. koliko donose prodavnice, a koliko kafići.
// Koristi iste podatke kao stubičasti graf (PrometPoGrupi), samo sabere sve mjesece za svaku grupu.
import { Alert, Paper, Typography } from "@mui/material";
import { PieChart } from "@mui/x-charts/PieChart";
import { formatKM } from "../format";
import type { Grupa } from "./PrometPoGrupi";
import { useAnalitika, TEKST_GRAFA } from "./useAnalitika";

type Props = {
    naslov: string;
    adresa: string;
    grupe: Grupa[];
};

// Jedan red iz upita: { mjesec: "2024-01", kafic: 2751.83, restoran: 1651.82, ... }
type Red = Record<string, string | number | null>;

export default function UdioPoGrupi({ naslov, adresa, grupe }: Props) {
    const { podaci, ucitava, greska } = useAnalitika<Red[]>(adresa);

    // Jedna kriška po grupi: zbir prometa svih mjeseci. Mjesec bez prodaje (null) se broji kao 0.
    // Dok nema podataka, nema ni kriški, pa graf pokaže "Učitavanje…" ili "Nema podataka…".
    const kriske =
        podaci && podaci.length > 0
            ? grupe.map((g, i) => ({
                id: i,
                label: g.naziv,
                value: podaci.reduce((zbir, red) => zbir + Number(red[g.kljuc] ?? 0), 0),
            }))
            : [];

    return (
        <Paper variant="outlined" sx={{ p: 2, height: "100%" }}>
            <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, mb: 1 }}>
                {naslov}
            </Typography>
            {greska ? (
                <Alert severity="error">Podaci se nisu učitali: {greska}</Alert>
            ) : (
                <PieChart
                    series={[
                        {
                            data: kriske,
                            innerRadius: 50, // rupa u sredini (donut chart): čita se lakše od pune pite
                            paddingAngle: 1,
                            cornerRadius: 3,
                            valueFormatter: (k) => formatKM(k.value),
                        },
                    ]}
                    loading={ucitava}
                    localeText={TEKST_GRAFA}
                    height={260}
                />
            )}
        </Paper>
    );
}