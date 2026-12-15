// Faza 2: stubičasti grafikon prometa po mjesecima, podijeljen u grupe (vrste kupaca ili kategorije).
import { Alert, Paper, Typography } from "@mui/material";
import { BarChart } from "@mui/x-charts/BarChart";
import { formatBrojOsa, formatKM, formatMjesec } from "../format";
import { useAnalitika, TEKST_GRAFA } from "./useAnalitika";

// Jedna grupa = jedna boja u stubu.
export type Grupa = { kljuc: string; naziv: string };

// Šta grafikon prima spolja.
type Props = {
    naslov: string;
    adresa: string;
    grupe: Grupa[];
};

// Jedan red iz upita: { mjesec: "2024-01", kafic: 2751.83, restoran: 1651.82, ... }
type Red = Record<string, string | number | null>;

export default function PrometPoGrupi({ naslov, adresa, grupe }: Props) {
    // Adresa dolazi spolja, pa isti grafikon radi i za vrste kupaca i za kategorije.
    const { podaci, ucitava, greska } = useAnalitika<Red[]>(adresa);

    return (
        <Paper variant="outlined" sx={{ p: 2, height: "100%" }}>
            <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, mb: 1 }}>
                {naslov}
            </Typography>
            {greska ? (
                <Alert severity="error">Podaci se nisu učitali: {greska}</Alert>
            ) : (
                <BarChart
                    dataset={podaci ?? []}
                    loading={ucitava}
                    localeText={TEKST_GRAFA}
                    xAxis={[{ scaleType: "band", dataKey: "mjesec", valueFormatter: formatMjesec }]}
                    yAxis={[{ valueFormatter: (v: number) => formatBrojOsa(v) }]}
                    series={grupe.map((g) => ({
                        dataKey: g.kljuc,
                        label: g.naziv,
                        stack: "ukupno",
                        valueFormatter: (v: number | null) => formatKM(v ?? 0),
                    }))}
                    height={260}
                />
            )}
        </Paper>
    );
}