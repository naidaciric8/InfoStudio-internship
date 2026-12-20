// Faza 3: ekran za pitanja asistentu. Šalje pitanje na POST /api/asistent
// i prikaže odgovor i alate koje je asistent pozvao (da se vidi odakle su podaci).
import { useState, type FormEvent } from "react";
import {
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
import { api, porukaGreske } from "../api";

type PozvaniAlat = { naziv: string; ulaz: unknown };
type Odgovor = { odgovor: string; alati: PozvaniAlat[] };

// Nazivi alata za prikaz (u kodu su na engleski način, camelCase).
const NAZIVI_ALATA: Record<string, string> = {
  najboljiKupci: "Najbolji kupci",
  najboljiProizvodi: "Najbolji proizvodi",
  narudzbeKojeStoje: "Narudžbe koje stoje",
  prognozaProdaje: "Prognoza prodaje",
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
  const [odgovor, setOdgovor] = useState<Odgovor | null>(null);
  const [ucitava, setUcitava] = useState(false);
  const [greska, setGreska] = useState<string | null>(null);

  async function posalji(e: FormEvent) {
    e.preventDefault(); // da forma ne osvježi stranicu
    if (pitanje.trim().length < 3 || ucitava) return;
    setUcitava(true);
    setGreska(null);
    setOdgovor(null);
    try {
      const rezultat = await api<Odgovor>("/api/asistent", {
        method: "POST",
        body: JSON.stringify({ pitanje }),
      });
      setOdgovor(rezultat);
    } catch (e) {
      setGreska(porukaGreske(e));
    } finally {
      setUcitava(false);
    }
  }

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h5" component="h1" sx={{ fontWeight: 600 }}>
          Asistent
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Pitaj nešto o kupcima, proizvodima, narudžbama ili prognozi. Asistent odgovara samo iz podataka.
        </Typography>
      </Box>

      <Paper variant="outlined" sx={{ p: 2 }}>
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
      </Paper>

      {ucitava && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, color: "text.secondary" }}>
          <CircularProgress size={20} />
          <Typography variant="body2">Asistent traži odgovor u podacima…</Typography>
        </Box>
      )}

      {greska && <Alert severity="error">Asistent nije odgovorio: {greska}</Alert>}

      {odgovor && (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Typography sx={{ whiteSpace: "pre-line" }}>{odgovor.odgovor || "Asistent nije napisao odgovor."}</Typography>

          <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>
            Pozvani alati
          </Typography>
          {odgovor.alati.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              Nijedan. Asistent nije čitao podatke, pa odgovor nije iz baze.
            </Typography>
          ) : (
            <Stack spacing={1}>
              {odgovor.alati.map((alat, i) => (
                <Box key={i} sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                  <Chip
                    icon={<BuildIcon />}
                    label={NAZIVI_ALATA[alat.naziv] ?? alat.naziv}
                    size="small"
                    color="primary"
                    variant="outlined"
                  />
                  <Typography variant="body2" color="text.secondary">
                    {opisUlaza(alat.ulaz) || "bez filtera"}
                  </Typography>
                </Box>
              ))}
            </Stack>
          )}
        </Paper>
      )}
    </Stack>
  );
}
