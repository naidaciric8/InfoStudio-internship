// Faza 2: stranica Analitika, složena kao dashboard (po uzoru na MUI Dashboard template).
// Gore KPI kartice, pa promet po mjesecima i udio po vrsti kupca, ispod dva grafa jedan pored drugog, pa top 10 tabele
// i narudžbe koje stoje. Grid: na mobitelu (xs) sve ide jedno ispod drugog, a na većem ekranu (md) jedno pored drugog.
import { useState } from "react";
import { Box, Grid, Stack, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { PERIOD_NAZIV, PERIODI, type Period } from "../../shared/analitika";
import { PeriodKontekst } from "./useAnalitika";
import PrometPoGrupi, { type Grupa } from "./PrometPoGrupi";
import PrometPoMjesecima from "./PrometPoMjesecima";
import UdioPoGrupi from "./UdioPoGrupi";
import TopKupci from "./TopKupci";
import TopProizvodi from "./TopProizvodi";
import NarudzbeKojeStoje from "./NarudzbeKojeStoje";
import KpiKartice from "./KpiKartice";
import PrognozaProdaje from "./PrognozaProdaje";

// Kolone iz sql/promet-po-vrsti-kupca.sql i kako se zovu u legendi.
const VRSTE_KUPACA: Grupa[] = [
  { kljuc: "kafic", naziv: "Kafić" },
  { kljuc: "restoran", naziv: "Restoran" },
  { kljuc: "prodavnica", naziv: "Prodavnica" },
  { kljuc: "hotel", naziv: "Hotel" },
  { kljuc: "kancelarija", naziv: "Kancelarija" },
];

// Kolone iz sql/promet-po-kategoriji.sql i kako se zovu u legendi.
const KATEGORIJE: Grupa[] = [
  { kljuc: "voda", naziv: "Voda" },
  { kljuc: "sokovi", naziv: "Sokovi" },
  { kljuc: "kafa_caj", naziv: "Kafa i čaj" },
  { kljuc: "grickalice", naziv: "Grickalice" },
  { kljuc: "slatkisi", naziv: "Slatkiši" },
  { kljuc: "potrosni", naziv: "Ugostiteljski potrošni" },
];

export default function Analitika() {
  // Izabrani period vrijedi za cijelu stranicu: kartice, grafove i tabele.
  const [period, setPeriod] = useState<Period>("12m");

  return (
    // Svi dijelovi unutar Providera čitaju period preko useAnalitika.
    <PeriodKontekst.Provider value={period}>
      {/* Naslov kao na ostalim stranicama, a desno izbor perioda (kao u MUI Dashboard templateu). */}
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        sx={{ justifyContent: "space-between", alignItems: { xs: "stretch", sm: "flex-end" }, mb: 2 }}
      >
        <Box>
          <Typography variant="h5" component="h1">
            Analitika
          </Typography>
          <Typography color="text.secondary">Pregled prodaje: promet, najbolji kupci i proizvodi.</Typography>
        </Box>
        <ToggleButtonGroup
          value={period}
          exclusive // samo jedno dugme može biti izabrano
          // Klik na već izabrano dugme pošalje null; tada period ostaje isti.
          onChange={(_e, novi: Period | null) => novi && setPeriod(novi)}
          size="small"
          aria-label="Period"
        >
          {PERIODI.map((p) => (
            <ToggleButton key={p} value={p}>
              {PERIOD_NAZIV[p]}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Stack>

      {/* size = koliko od 12 kolona zauzima dio: 12 je cijela širina, 6 pola, 8 dvije trećine, 4 jedna trećina. */}
      <Grid container spacing={2}>
        {/* Prvi red: ključni brojevi (KPI kartice), da se odmah vidi kako posao ide. */}
        <Grid size={12}>
          <KpiKartice />
        </Grid>

        <Grid size={{ xs: 12, md: 8 }}>
          <PrometPoMjesecima />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <UdioPoGrupi
            naslov="Udio po vrsti kupca"
            adresa="/api/analitika/promet-po-vrsti-kupca"
            grupe={VRSTE_KUPACA}
          />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <PrometPoGrupi
            naslov="Promet po vrsti kupca"
            adresa="/api/analitika/promet-po-vrsti-kupca"
            grupe={VRSTE_KUPACA}
          />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <PrometPoGrupi naslov="Promet po kategoriji" adresa="/api/analitika/promet-po-kategoriji" grupe={KATEGORIJE} />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <TopKupci />
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <TopProizvodi />
        </Grid>
        {/* Faza 3: prognoza ne zavisi od izabranog perioda, uvijek je za narednih 8 sedmica. */}
        <Grid size={12}>
          <PrognozaProdaje />
        </Grid>
        <Grid size={12}>
          <NarudzbeKojeStoje />
        </Grid>
      </Grid>
    </PeriodKontekst.Provider>
  );
}