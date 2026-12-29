// Osnovni raspored aplikacije: traka na vrhu i sadržaj stranice.
// Tabovi u traci biraju šta se vidi: narudžbe, šifarnici (kupci, proizvodi), analitika (Faza 2) ili asistent (Faza 3).
import { useEffect, useState } from "react";
import { AppBar, Box, Button, Container, Tab, Tabs, Toolbar, Typography } from "@mui/material";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import ListaNarudzbi from "./narudzbe/ListaNarudzbi";
import Analitika from "./analitika/Analitika";
import ListaKupaca from "./sifarnici/ListaKupaca";
import ListaProizvoda from "./sifarnici/ListaProizvoda";
import Asistent from "./asistent/Asistent";
import Prijava from "./prijava/Prijava";
import Dobrodoslica from "./prijava/Dobrodoslica";
import { api, porukaGreske } from "./api";
import type { Korisnik } from "../shared/prijava";

type Stranica = "narudzbe" | "kupci" | "proizvodi" | "analitika" | "asistent";

export default function App() {
  const [stranica, setStranica] = useState<Stranica>("narudzbe");
  const [korisnik, setKorisnik] = useState<Korisnik | null>(null);
  const [provjeravam, setProvjeravam] = useState(true);
  const [dobrodoslica, setDobrodoslica] = useState(false);

  // Kada se aplikacija otvori, pitaj server ko je prijavljen.
  useEffect(() => {
    api<Korisnik>("/api/ja")
      .then(setKorisnik)
      .catch(() => setKorisnik(null))
      .finally(() => setProvjeravam(false));
  }, []);

  async function odjaviSe() {
    try {
      await api("/api/odjava", { method: "POST" });
      setKorisnik(null);
      setStranica("narudzbe");
    } catch (e) {
      alert(porukaGreske(e));
    }
  }

  // Dobrodošlica ide samo poslije prijave, ne i kad se stranica osvježi.
  function prijavljen(k: Korisnik) {
    setKorisnik(k);
    setDobrodoslica(true);
  }

  if (provjeravam) return null;
  if (!korisnik) return <Prijava onPrijava={prijavljen} />;

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      {dobrodoslica && <Dobrodoslica ime={korisnik.ime} onKraj={() => setDobrodoslica(false)} />}
      <AppBar position="sticky">
        <Toolbar>
          {/* Logo: bijela ikona u tamnoplavom kvadratu */}
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: "10px",
              bgcolor: "primary.main",
              color: "primary.contrastText",
              display: "grid",
              placeItems: "center",
              mr: 1.5,
            }}
          >
            <ReceiptLongIcon fontSize="small" />
          </Box>
          <Typography variant="h6" component="div" sx={{ color: "primary.main", mr: 3 }}>
            Distribucija
          </Typography>
          <Tabs
            value={stranica}
            onChange={(_e, nova: Stranica) => setStranica(nova)}
            variant="scrollable"
            sx={{ flexGrow: 1 }}
          >
            <Tab label="Narudžbe" value="narudzbe" />
            <Tab label="Kupci" value="kupci" />
            <Tab label="Proizvodi" value="proizvodi" />
            <Tab label="Analitika" value="analitika" />
            <Tab label="Asistent" value="asistent" />
          </Tabs>
          <Typography variant="body2" sx={{ color: "text.secondary", mx: 2 }}>
            {korisnik.ime}
          </Typography>
          <Button size="small" onClick={odjaviSe}>
            Odjavi se
          </Button>
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
        {stranica === "narudzbe" && <ListaNarudzbi />}
        {stranica === "kupci" && <ListaKupaca />}
        {stranica === "proizvodi" && <ListaProizvoda />}
        {stranica === "analitika" && <Analitika />}
        {stranica === "asistent" && <Asistent />}
      </Container>
    </Box>
  );
}
