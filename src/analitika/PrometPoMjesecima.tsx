// Faza 2: grafik prometa po mjesecima (MUI X Charts).
// Podatke daje server na /api/analitika/promet-po-mjesecima (upit: sql/promet-po-mjesecima.sql).
import { Alert, Paper, Typography } from "@mui/material";
import { LineChart } from "@mui/x-charts/LineChart";
import { formatBrojOsa, formatKM } from "../format";
import { useAnalitika, TEKST_GRAFA } from "./useAnalitika";

// Jedan red iz upita: npr. { mjesec: "2024-01", promet: 8505.32 }
type MjesecPromet = { mjesec: string; promet: number };

export default function PrometPoMjesecima() {
  // Podatke, učitavanje i grešku daje zajednički hook.
  const { podaci, ucitava, greska } = useAnalitika<MjesecPromet[]>("/api/analitika/promet-po-mjesecima");

  return (
    <Paper sx={{ p: 2 }}>
      <Typography variant="h6" gutterBottom>
        Promet po mjesecima
      </Typography>
      {greska && <Alert severity="error">Podaci se nisu učitali: {greska}</Alert>}
      <LineChart
        dataset={podaci ?? []}
        loading={ucitava}
        localeText={TEKST_GRAFA}
        xAxis={[{ scaleType: "point", dataKey: "mjesec" }]}
        yAxis={[{ valueFormatter: (v: number) => formatBrojOsa(v) }]}
        series={[{ dataKey: "promet", label: "Promet", valueFormatter: (v) => formatKM(v ?? 0) }]}
        height={320}
      />
    </Paper>
  );
}