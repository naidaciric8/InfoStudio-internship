// Faza 2: stubičasti grafikon prometa po mjesecima, podijeljen u grupe (vrste kupaca ili kategorije).
import { useEffect, useState } from "react";
import { Alert, Paper, Typography } from "@mui/material";
import { BarChart } from "@mui/x-charts/BarChart";
import { api, porukaGreske } from "../api";
import { formatBrojOsa, formatKM } from "../format";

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
const [podaci, setPodaci] = useState<Red[]>([]);
const [greska, setGreska] = useState<string | null>(null);

// Kada se grafikon prikaže, pitaj server za podatke.
useEffect(() => {
    api<Red[]>(adresa)
        .then(setPodaci)
        .catch((e) => setGreska(porukaGreske(e)));

}, [adresa]);

return (
    <Paper sx={{ p: 2 }}>
        <Typography variant="h6" gutterBottom>
            {naslov}
        </Typography>
        {greska && <Alert severity="error">Podaci se nisu učitali: {greska}</Alert>}
        <BarChart
            dataset={podaci}
            xAxis={[{ scaleType: "band", dataKey: "mjesec" }]}
            yAxis={[{ valueFormatter: (v: number) => formatBrojOsa(v) }]}
            series={grupe.map((g) => ({
                dataKey: g.kljuc,
                label: g.naziv,
                stack: "ukupno",
                valueFormatter: (v: number | null) => formatKM(v ?? 0),
            }))}
            height={360}
        />
    </Paper>
);
}
