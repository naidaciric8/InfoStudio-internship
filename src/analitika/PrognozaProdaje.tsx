// Faza 3: grafik prognoze prodaje za jednu kategoriju (MUI X Charts).
// Puna linija = stvarna prodaja zadnjih 26 sedmica, isprekidana = prognoza za narednih 8 sedmica,
// a osjenčeni pojas = raspon p10–p90 (prava vrijednost je u njemu u oko 80 % slučajeva).
// Podatke daje server na /api/analitika/prognoza (upit: sql/prognoza.sql), a prognozu računa prognoza/main.py.
import { useState } from "react";
import { Alert, MenuItem, Paper, Stack, TextField, Typography, useTheme } from "@mui/material";
import { LineChart, lineClasses } from "@mui/x-charts/LineChart";
import { formatBrojOsa } from "../format";
import { useAnalitika, TEKST_GRAFA } from "./useAnalitika";

// Jedan red iz upita: ili stvarna sedmica (ima "stvarno"), ili sedmica prognoze (ima srednja, p10 i p90).
type Red = {
  kategorija: string;
  sedmica: string;
  stvarno: number | null;
  srednja: number | null;
  p10: number | null;
  p90: number | null;
};

// "2025-12-29" → "29.12."
function kratkiDatum(sedmica: string) {
  const [, mjesec, dan] = sedmica.split("-");
  return `${dan}.${mjesec}.`;
}

// Broj u tooltipu, npr. "641 kom". Za prazno (null) vrati null, pa se red u tooltipu ne prikaže.
function komada(v: number | null) {
  return v === null ? null : `${formatBrojOsa(v)} kom`;
}

export default function PrognozaProdaje() {
  const { podaci, ucitava, greska } = useAnalitika<Red[]>("/api/analitika/prognoza");
  // Sve tri stvari u istoj boji teme: stvarno puna linija, prognoza isprekidana, raspon blijedo.
  const boja = useTheme().palette.primary.main;
  const [kategorija, setKategorija] = useState("Voda");

  // Nazivi kategorija iz podataka, svaki samo jednom (Set izbaci ponavljanja).
  const kategorije = [...new Set((podaci ?? []).map((r) => r.kategorija))];
  // Samo redovi izabrane kategorije (server ih šalje poredane po sedmici).
  const redovi = (podaci ?? []).filter((r) => r.kategorija === kategorija);
  // Indeks zadnje stvarne sedmice: tu prognoza "kreće", da se linije spoje.
  const zadnjaStvarna = redovi.map((r) => r.stvarno !== null).lastIndexOf(true);

  // Raspon crtamo kao dva naslagana sloja (stack): donji do p10 je providan,
  // a gornji, visok p90 − p10, je osjenčen. Tako se vidi samo pojas između p10 i p90.
  const dataset = redovi.map((r, i) => {
    const spoj = i === zadnjaStvarna;
    return {
      sedmica: kratkiDatum(r.sedmica),
      stvarno: r.stvarno,
      prognoza: spoj ? r.stvarno : r.srednja,
      donja: spoj ? r.stvarno : r.p10,
      raspon: spoj ? 0 : r.p10 !== null && r.p90 !== null ? r.p90 - r.p10 : null,
      p10: r.p10,
      p90: r.p90,
    };
  });

  return (
    <Paper variant="outlined" sx={{ p: 2, height: "100%" }}>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1, gap: 2 }}>
        <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600 }}>
          Prognoza prodaje za narednih 8 sedmica
        </Typography>
        <TextField
          select
          size="small"
          label="Kategorija"
          value={kategorija}
          onChange={(e) => setKategorija(e.target.value)}
          sx={{ minWidth: 200 }}
        >
          {kategorije.map((k) => (
            <MenuItem key={k} value={k}>
              {k}
            </MenuItem>
          ))}
        </TextField>
      </Stack>

      {greska ? (
        <Alert severity="error">Podaci se nisu učitali: {greska}</Alert>
      ) : !ucitava && podaci?.length === 0 ? (
        // Tabela prognoze je prazna, npr. odmah nakon npm run baza.
        <Alert severity="info">Prognoza još nije izračunata. Pokreni skriptu: cd prognoza, pa uv run main.py.</Alert>
      ) : (
        <LineChart
          dataset={dataset}
          loading={ucitava}
          localeText={TEKST_GRAFA}
          xAxis={[{ scaleType: "point", dataKey: "sedmica" }]}
          yAxis={[{ valueFormatter: (v: number) => formatBrojOsa(v) }]}
          series={[
            { id: "stvarno", dataKey: "stvarno", label: "Stvarna prodaja", color: boja, showMark: false, valueFormatter: komada },
            // Donji, providan sloj: nema naziv ni red u tooltipu.
            { id: "donja", dataKey: "donja", stack: "raspon", area: true, color: boja, showMark: false, valueFormatter: () => null },
            {
              id: "raspon",
              dataKey: "raspon",
              stack: "raspon",
              area: true,
              color: boja,
              showMark: false,
              label: "Raspon (p10–p90)",
              // U tooltipu pokaži "od – do", a ne samo visinu pojasa.
              valueFormatter: (_v, { dataIndex }) => {
                const red = dataset[dataIndex];
                return red.p10 === null || red.p90 === null ? null : `${komada(red.p10)} – ${komada(red.p90)}`;
              },
            },
            { id: "prognoza", dataKey: "prognoza", label: "Prognoza", color: boja, showMark: false, valueFormatter: komada },
          ]}
          sx={{
            // Pomoćni slojevi raspona nemaju liniju, samo površinu.
            [`& .${lineClasses.line}[data-series="donja"], & .${lineClasses.line}[data-series="raspon"]`]: {
              display: "none",
            },
            [`& .${lineClasses.area}[data-series="donja"]`]: { fill: "transparent" },
            [`& .${lineClasses.area}[data-series="raspon"]`]: { opacity: 0.15 },
            // Prognoza je isprekidana, da se odmah vidi da to nije stvarna prodaja.
            [`& .${lineClasses.line}[data-series="prognoza"]`]: { strokeDasharray: "6 4" },
          }}
          height={300}
        />
      )}
    </Paper>
  );
}