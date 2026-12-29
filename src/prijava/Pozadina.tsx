// Zamućena stranica iza forme za prijavu. Tekst je izmišljen i isti za sve:
// korisnik još nije prijavljen, pa ne smije vidjeti nijednu pravu narudžbu.
import { Box, Button, Chip, Typography } from "@mui/material";

const KUPCI = ["Kupac A", "Kupac broj dva", "Kupac C", "Kupac i sinovi", "Kupac E", "Kupac broj šest", "Kupac G"];
const REDOVI = [...KUPCI, ...KUPCI, ...KUPCI];

export default function Pozadina() {
  return (
    <Box
      aria-hidden
      inert
      sx={{ position: "absolute", inset: -16, p: { xs: 4, md: 7 }, bgcolor: "background.default", filter: "blur(4px)", opacity: 0.7 }}
    >
      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 3 }}>
        <Typography variant="h5" component="p">
          Narudžbe
        </Typography>
        <Button variant="contained">Nova narudžba</Button>
      </Box>
      <Box sx={{ bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: 1 }}>
        {REDOVI.map((kupac, i) => (
          <Box
            key={i}
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr 1fr", md: "1fr 1.6fr 1fr 0.7fr" },
              alignItems: "center",
              height: 52,
              px: 2.5,
              borderBottom: 1,
              borderColor: "divider",
            }}
          >
            <Typography variant="body2">N-0000-00000</Typography>
            <Typography variant="body2">{kupac}</Typography>
            <Box sx={{ display: { xs: "none", md: "block" } }}>
              <Chip size="small" variant="outlined" label="Status" />
            </Box>
            <Typography variant="body2" sx={{ display: { xs: "none", md: "block" }, textAlign: "right" }}>
              000,00 KM
            </Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
