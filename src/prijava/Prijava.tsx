// Ekran za prijavu: email i lozinka. Vidi ga samo korisnik koji nije prijavljen.
// Provjera: ista Zod šema kao na serveru (shared/prijava.ts).
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from "@mui/material";
import { api, porukaGreske } from "../api";
import { PrijavaSema, type Korisnik, type PrijavaUlaz } from "../../shared/prijava";

type Props = { onPrijava: (korisnik: Korisnik) => void };

export default function Prijava({ onPrijava }: Props) {
    const [greska, setGreska] = useState<string | null>(null);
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
        <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", bgcolor: "background.default", p: 2 }}>
            <Paper sx={{ p: 4, width: "100%", maxWidth: 400 }}>
                <form onSubmit={handleSubmit(prijavi)} noValidate>
                    <Stack spacing={2}>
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
                            type="password"
                            autoComplete="current-password"
                            error={!!errors.lozinka}
                            helperText={errors.lozinka?.message}
                        />
                        <Button type="submit" variant="contained" disabled={isSubmitting}>
                            {isSubmitting ? "Prijavljujem…" : "Prijavi se"}
                        </Button>
                    </Stack>
                </form>
            </Paper>
        </Box>
    );
}