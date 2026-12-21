// Faza 2: grafik prometa po mjesecima (MUI X Charts).
// Podatke daje server na /api/analitika/promet-po-mjesecima (upit: sql/promet-po-mjesecima.sql).
import { Alert, Paper, Typography } from "@mui/material";
import { LineChart } from "@mui/x-charts/LineChart";
import { formatBrojOsa, formatKM, formatMjesec } from "../format";
import { useAnalitika, TEKST_GRAFA } from "./useAnalitika";

// Jedan red iz upita: npr. { mjesec: "2024-01", promet: 8505.32 }
type MjesecPromet = { mjesec: string; promet: number };

export default function PrometPoMjesecima() {
  // Podatke, učitavanje i grešku daje zajednički hook.
  const { podaci, ucitava, greska } = useAnalitika<MjesecPromet[]>("/api/analitika/promet-po-mjesecima");

  return (
    // height: 100% da kartica bude visoka kao susjedna u istom redu Grida.
    <Paper variant="outlined" sx={{ p: 2, height: "100%" }}>
      <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, mb: 1 }}>
        Promet po mjesecima
      </Typography>
      {/* Kod greške samo poruka: prazan graf bi pisao "Nema podataka", a podaci postoje, samo nisu stigli. */}
      {greska ? (
        <Alert severity="error">Podaci se nisu učitali: {greska}</Alert>
      ) : (
        <LineChart
          dataset={podaci ?? []}
          loading={ucitava}
          localeText={TEKST_GRAFA}
          xAxis={[{ scaleType: "point", dataKey: "mjesec", valueFormatter: formatMjesec }]}
          yAxis={[{ valueFormatter: (v: number) => formatBrojOsa(v) }]}
          // Kad je samo jedan mjesec (npr. filter "30 dana"), nema linije između tačaka, pa se tačka mora vidjeti.
          series={[{ dataKey: "promet", label: "Promet", valueFormatter: (v) => formatKM(v ?? 0), showMark: podaci?.length === 1 }]}
          height={260}
          hideLegend
        />
      )}
    </Paper>
  );
}