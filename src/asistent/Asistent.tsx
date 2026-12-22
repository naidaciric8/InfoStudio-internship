// Faza 3: ekran za pitanja asistentu. Šalje pitanje na POST /api/asistent
// i prikaže odgovor i alate koje je asistent pozvao (da se vidi odakle su podaci).
import { useState, type FormEvent } from "react";
import {
  Avatar,
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import SendIcon from "@mui/icons-material/Send";
import BuildIcon from "@mui/icons-material/Build";
import SmartToyIcon from "@mui/icons-material/SmartToy"
import { api, porukaGreske } from "../api";

type PozvaniAlat = { naziv: string; ulaz: unknown };
type Odgovor = { odgovor: string; alati: PozvaniAlat[] };
// Jedna poruka u razgovoru: pitanje korisnika ili odgovor asistenta (s alatima koje je pozvao).
type Poruka =
  | { od: "korisnik"; tekst: string }
  | { od: "asistent"; tekst: string; alati: PozvaniAlat[] };


// Nazivi alata za prikaz (u kodu su na engleski način, camelCase).
const NAZIVI_ALATA: Record<string, string> = {
  najboljiKupci: "Najbolji kupci",
  najboljiProizvodi: "Najbolji proizvodi",
  narudzbeKojeStoje: "Narudžbe koje stoje",
  prognozaProdaje: "Prognoza prodaje",
  prometPoKategoriji: "Promet po kategoriji",
};

// Primjeri pitanja: klik upiše pitanje u polje.
const PRIMJERI = [
  "Koji kafići u Mostaru su najviše naručivali ljeti?",
  "Koji su najprodavaniji sokovi u 2025.?",
  "Koje narudžbe najduže stoje?",
  "Kolika je prognoza prodaje vode za narednih 8 sedmica?",
];

// Ulaz alata kao kratak tekst, bez praznih (null) filtera, npr. "grad: Mostar, mjeseci: 6, 7, 8".
function opisUlaza(ulaz: unknown) {
  if (!ulaz || typeof ulaz !== "object") return "";
  return Object.entries(ulaz)
    .filter(([, vrijednost]) => vrijednost !== null)
    .map(([kljuc, vrijednost]) => `${kljuc}: ${Array.isArray(vrijednost) ? vrijednost.join(", ") : vrijednost}`)
    .join(", ");
}

export default function Asistent() {
  const [pitanje, setPitanje] = useState("");
  const [razgovor, setRazgovor] = useState<Poruka[]>([]);
  const [ucitava, setUcitava] = useState(false);
  const [greska, setGreska] = useState<string | null>(null);

  async function posalji(e: FormEvent) {
    e.preventDefault(); // da forma ne osvježi stranicu
    const tekst = pitanje.trim();
    if (tekst.length < 3 || ucitava) return;

    // Pitanje odmah ide u razgovor, a polje se isprazni (kao u chatu).
    setRazgovor((prije) => [...prije, { od: "korisnik", tekst }]);
    setPitanje("");
    setUcitava(true);
    setGreska(null);
    try {
      const rezultat = await api<Odgovor>("/api/asistent", {
        method: "POST",
        // Uz pitanje šaljemo i zadnjih 10 poruka razgovora, da asistent zna šta je već pitno.
        body: JSON.stringify({
          pitanje: tekst,
          historija: razgovor.slice(-10).map((p) => ({ od: p.od, tekst: p.tekst })),
        }),

      });
      // Odgovor se doda na kraj razgovora, zajedno s alatima koje je asistent pozvao.
      setRazgovor((prije) => [...prije, { od: "asistent", tekst: rezultat.odgovor, alati: rezultat.alati }]);
    } catch (e) {
      setGreska(porukaGreske(e));
    } finally {
      setUcitava(false);
    }
  }

  return (
    <Stack spacing={2}>
      <Box>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Typography variant="h5" component="h1" sx={{ fontWeight: 600 }}>
            Asistent
          </Typography>
          {/* Novi razgovor: obriše poruke, pa asistent kreće bez prethodnih pitanja. */}
          <Button size="small" onClick={() => setRazgovor([])} disabled={ucitava || razgovor.length === 0}>
            Novi razgovor
          </Button>
        </Box>
        <Typography variant="body2" color="text.secondary">
          Pitaj nešto o kupcima, proizvodima, narudžbama ili prognozi. Asistent odgovara samo iz podataka.
        </Typography>
      </Box>
      <Paper variant="outlined" sx={{ p: 2 }}>
        {/* Razgovor: pitanja desno, odgovori lijevo */}
        <Stack spacing={2} sx={{ mb: 2 }}>
          {razgovor.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ textAlign: "center", py: 3 }}>
              Još nema pitanja. Napiši svoje ili klikni neki primjer ispod.
            </Typography>
          )}

          {razgovor.map((poruka, i) =>
            poruka.od === "korisnik" ? (
              // Pitanje korisnika: plavi oblačić desno
              <Box key={i} sx={{ display: "flex", justifyContent: "flex-end" }}>
                <Box
                  sx={{
                    bgcolor: "primary.main",
                    color: "primary.contrastText",
                    px: 2,
                    py: 1,
                    borderRadius: 3,
                    maxWidth: "75%",
                  }}
                >
                  <Typography>{poruka.tekst}</Typography>
                </Box>
              </Box>
            ) : (
              // Odgovor asistenta: ikonica i sivi oblačić lijevo, ispod su pozvani alati
              <Box key={i} sx={{ display: "flex", gap: 1.5, alignItems: "flex-start" }}>
                <Avatar sx={{ bgcolor: "primary.main", width: 32, height: 32 }}>
                  <SmartToyIcon fontSize="small" />
                </Avatar>
                <Box sx={{ bgcolor: "grey.100", px: 2, py: 1, borderRadius: 3, maxWidth: "75%" }}>
                  <Typography sx={{ whiteSpace: "pre-line" }}>
                    {poruka.tekst || "Asistent nije napisao odgovor."}
                  </Typography>
                  {poruka.alati.length === 0 ? (
                    <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
                      Bez alata: odgovor nije iz baze.
                    </Typography>
                  ) : (
                    <Stack spacing={0.5} sx={{ mt: 1 }}>
                      {poruka.alati.map((alat, j) => (
                        <Box key={j} sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                          <Chip
                            icon={<BuildIcon />}
                            label={NAZIVI_ALATA[alat.naziv] ?? alat.naziv}
                            size="small"
                            color="primary"
                            variant="outlined"
                          />
                          <Typography variant="caption" color="text.secondary">
                            {opisUlaza(alat.ulaz) || "bez filtera"}
                          </Typography>
                        </Box>
                      ))}
                    </Stack>
                  )}
                </Box>
              </Box>
            ),
          )}

          {/* Dok čeka odgovor: ikonica i krug koji se vrti */}
          {ucitava && (
            <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", color: "text.secondary" }}>
              <Avatar sx={{ bgcolor: "primary.main", width: 32, height: 32 }}>
                <SmartToyIcon fontSize="small" />
              </Avatar>
              <CircularProgress size={18} />
              <Typography variant="body2">Asistent traži odgovor u podacima…</Typography>
            </Box>
          )}

          {greska && <Alert severity="error">Asistent nije odgovorio: {greska}</Alert>}
        </Stack>

        {/* Polje za pitanje na dnu, kao u chatu */}
        <Box component="form" onSubmit={posalji} sx={{ display: "flex", gap: 1 }}>
          <TextField
            fullWidth
            size="small"
            label="Pitanje"
            value={pitanje}
            onChange={(e) => setPitanje(e.target.value)}
            disabled={ucitava}
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />
          <Button
            type="submit"
            variant="contained"
            endIcon={<SendIcon />}
            disabled={ucitava || pitanje.trim().length < 3}
          >
            Pitaj
          </Button>
        </Box>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mt: 1.5 }}>
          {PRIMJERI.map((primjer) => (
            <Chip key={primjer} label={primjer} size="small" variant="outlined" onClick={() => setPitanje(primjer)} />
          ))}
        </Stack>
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.5 }}>
          Asistent odgovara samo na pitanja o kupcima, proizvodima, narudžbama i prognozi prodaje, i to samo iz podataka u aplikaciji.
        </Typography>
      </Paper>
    </Stack>
  );
}
