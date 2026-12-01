// Faza 2: stranica Analitika. Ovdje se slažu svi grafikoni i tabele, jedan ispod drugog.
import { Stack } from "@mui/material";
import PrometPoGrupi, { type Grupa } from "./PrometPoGrupi";
import PrometPoMjesecima from "./PrometPoMjesecima";
import TopKupci from "./TopKupci";
import TopProizvodi from "./TopProizvodi";
import NarudzbeKojeStoje from "./NarudzbeKojeStoje";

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
    <Stack spacing={3}>
      <PrometPoMjesecima />
      {/* Dvije tabele: na mobitelu jedna ispod druge, na većem ekranu jedna pored druge. */}
      <Stack direction={{ xs: "column", md: "row" }} spacing={3}>
        <TopKupci />
        <TopProizvodi />
      </Stack>
      <PrometPoGrupi
        naslov="Promet po vrsti kupca"
        adresa="/api/analitika/promet-po-vrsti-kupca"
        grupe={VRSTE_KUPACA}
      />
      <PrometPoGrupi
        naslov="Promet po kategoriji"
        adresa="/api/analitika/promet-po-kategoriji"
        grupe={KATEGORIJE}
      />
      <NarudzbeKojeStoje />
    </Stack>
  );
}