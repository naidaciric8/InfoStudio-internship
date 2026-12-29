// Ekran za prijavu: lijevo današnji datum, desno forma na mutnom staklu. Vidi ga samo neprijavljen korisnik.
// Provjera: ista Zod šema kao na serveru (shared/prijava.ts).
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Box, Button, IconButton, InputAdornment, Stack, TextField, Typography } from "@mui/material";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";
import { api, porukaGreske } from "../api";
import Datum from "./Datum";
import Pozadina from "./Pozadina";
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
        <Box sx={{ minHeight: "100vh", display: "grid", gridTemplateColumns: { xs: "1fr", md: "42% 58%" } }}>
            {/* Plava strana: gore logo, u sredini današnji datum. Na mobitelu je sakrivena. */}
            <Box
                sx={{
                    display: { xs: "none", md: "flex" },
                    flexDirection: "column",
                    alignItems: "center",
                    py: 6,
                    bgcolor: "primary.main",
                    color: "primary.contrastText",
                }}
            >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                    <ReceiptLongIcon sx={{ fontSize: 40 }} />
                    <Typography variant="h4" component="p" sx={{ fontWeight: 700 }}>
                        Distribucija
                    </Typography>
                </Box>
                {/* my: auto stavi kalendar na sredinu preostalog prostora */}
                <Box sx={{ my: "auto" }}>
                    <Datum />
                </Box>
            </Box>

            {/* Forma na mutnom staklu, a iza nje zamućena stranica */}
            <Box sx={{ position: "relative", overflow: "hidden", display: "grid", placeItems: "center", p: 3 }}>
                <Pozadina />
                <Box
                    component="form"
                    onSubmit={handleSubmit(prijavi)}
                    noValidate
                    sx={{
                        position: "relative",
                        width: "100%",
                        maxWidth: 440,
                        p: 4,
                        borderRadius: 2,
                        border: "1px solid rgba(30, 58, 95, 0.12)",
                        bgcolor: "rgba(255, 255, 255, 0.78)",
                        backdropFilter: "blur(16px)",
                        boxShadow: "0 12px 40px rgba(30, 58, 95, 0.14)",
                    }}
                >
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
                        <Typography variant="body2" sx={{ color: "text.secondary", textAlign: "center" }}>
                            Zaboravljena lozinka? Javi se administratoru.
                        </Typography>
                    </Stack>
                </Box>
            </Box>
        </Box>
    );
}
