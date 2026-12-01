// Faza 2: grafik prometa po mjesecima (MUI X Charts).
// Podatke daje server na /api/analitika/promet-po-mjesecima (upit: sql/promet-po-mjesecima.sql).
import { useEffect, useState } from "react";
import { Alert, Paper, Typography } from "@mui/material";
import { LineChart } from "@mui/x-charts/LineChart";
import { api, porukaGreske } from "../api";
import { formatBrojOsa, formatKM } from "../format";

// Jedan red iz upita: npr. { mjesec: "2024-01", promet: 8505.32 }
type MjesecPromet = { mjesec: string; promet: number };

export default function PrometPoMjesecima() {
  const [podaci, setPodaci] = useState<MjesecPromet[]>([]);
  const [greska, setGreska] = useState<string | null>(null);

  // Kad se grafik prvi put prikaže, pitaj server za podatke.
  useEffect(() => {
    api<MjesecPromet[]>("/api/analitika/promet-po-mjesecima")
      .then(setPodaci)
      .catch((e) => setGreska(porukaGreske(e)));
  }, []);

  return (
    <Paper sx={{ p: 2 }}>
      <Typography variant="h6" gutterBottom>
        Promet po mjesecima
      </Typography>
      {greska && <Alert severity="error">Podaci se nisu učitali: {greska}</Alert>}
      <LineChart
        dataset={podaci}
        xAxis={[{ scaleType: "point", dataKey: "mjesec" }]}
        yAxis={[{ valueFormatter: (v: number) => formatBrojOsa(v) }]}
        series={[{ dataKey: "promet", label: "Promet", valueFormatter: (v) => formatKM(v ?? 0) }]}
        height={320}
      />
    </Paper>
  );
}
