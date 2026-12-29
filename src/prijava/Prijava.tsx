// Ekran za prijavu: lijevo plava strana s logom, desno forma. Vidi ga samo korisnik koji nije prijavljen.
// Provjera: ista Zod šema kao na serveru (shared/prijava.ts).
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Box, Button, IconButton, InputAdornment, Stack, TextField, Typography } from "@mui/material";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";
import { api, porukaGreske } from "../api";
import { PrijavaSema, type Korisnik, type PrijavaUlaz } from "../../shared/prijava";

type Props = { onPrijava: (korisnik: Korisnik) => void };

export default function Prijava({ onPrijava }: Props) {
  const [greska, setGreska] = useState<string | null>(null);
  const [vidljiva, setVidljiva] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<PrijavaUlaz>({
    resolver: zodResolver(PrijavaSema),
    defaultValues: { email: "", lozinka: "" },
  });

  async function prijavi(podaci: PrijavaUlaz) {
    setGreska(null);
    try {
      const korisnik = await api<Korisnik>("/api/prijava", { method: "POST", body: JSON.stringify(podaci) });
      onPrijava(korisnik);
    } catch (e) {
      setGreska(porukaGreske(e));
    }
  }

  return (
    <Box sx={{ minHeight: "100vh", display: "grid", gridTemplateColumns: { xs: "1fr", md: "45% 55%" } }}>
      {/* Plava strana: na mobitelu je sakrivena */}
      <Box
        sx={{
          display: { xs: "none", md: "grid" },
          placeContent: "center",
          justifyItems: "center",
          bgcolor: "primary.main",
          color: "primary.contrastText",
        }}
      >
        <ReceiptLongIcon sx={{ fontSize: 64, mb: 2 }} />
        <Typography variant="h4" component="p" sx={{ fontWeight: 700 }}>
          Distribucija
        </Typography>
      </Box>

      {/* Forma */}
      <Box sx={{ display: "grid", placeItems: "center", bgcolor: "background.paper", p: 3 }}>
        <Box component="form" onSubmit={handleSubmit(prijavi)} noValidate sx={{ width: "100%", maxWidth: 380 }}>
          <Stack spacing={2.5}>
            <Typography variant="h5" component="h1">
              Prijava
            </Typography>
            {greska && <Alert severity="error">{greska}</Alert>}
            <TextField
              {...register("email")}
              label="Email"
              type="email"
              autoComplete="username"
              autoFocus
              error={!!errors.email}
              helperText={errors.email?.message}
            />
            <TextField
              {...register("lozinka")}
              label="Lozinka"
              type={vidljiva ? "text" : "password"}
              autoComplete="current-password"
              error={!!errors.lozinka}
              helperText={errors.lozinka?.message}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        aria-label={vidljiva ? "Sakrij lozinku" : "Prikaži lozinku"}
                        onClick={() => setVidljiva(!vidljiva)}
                        edge="end"
                      >
                        {vidljiva ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
            />
            <Button type="submit" variant="contained" size="large" disabled={isSubmitting}>
              {isSubmitting ? "Prijavljujem…" : "Prijavi se"}
            </Button>
          </Stack>
        </Box>
      </Box>
    </Box>
  );
}
