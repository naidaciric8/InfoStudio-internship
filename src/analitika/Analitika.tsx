// Faza 2: stranica Analitika, složena kao dashboard (po uzoru na MUI Dashboard template).
// Gore KPI kartice, pa promet po mjesecima i udio po vrsti kupca, ispod dva grafa jedan pored drugog, pa top 10 tabele
// i narudžbe koje stoje. Grid: na mobitelu (xs) sve ide jedno ispod drugog, a na većem ekranu (md) jedno pored drugog.
import { Box, Grid, Typography } from "@mui/material";
import PrometPoGrupi, { type Grupa } from "./PrometPoGrupi";
import PrometPoMjesecima from "./PrometPoMjesecima";
import UdioPoGrupi from "./UdioPoGrupi";
import TopKupci from "./TopKupci";
import TopProizvodi from "./TopProizvodi";
import NarudzbeKojeStoje from "./NarudzbeKojeStoje";
import KpiKartice from "./KpiKartice";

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
  return (
    <>
      {/* Naslov kao na ostalim stranicama (Narudžbe, Kupci, Proizvodi) */}
      <Box sx={{ mb: 2 }}>
        <Typography variant="h5" component="h1">
          Analitika
        </Typography>
        <Typography color="text.secondary">Pregled prodaje: promet, najbolji kupci i proizvodi.</Typography>
      </Box>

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

        <Grid size={12}>
          <NarudzbeKojeStoje />
        </Grid>
      </Grid>
    </>
  );
}