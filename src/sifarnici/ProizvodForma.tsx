// Forma za novi proizvod i za izmjenu postojećeg (ista forma), u dijalogu. Isti obrazac kao KupacForma.
// Provjera: ista Zod šema kao na serveru (shared/proizvod.ts).
// Novi proizvod: POST /api/proizvodi. Izmjena: forma se popuni proizvodom i šalje PUT /api/proizvodi/:id.
import { useEffect, useState } from "react";
import { Controller, useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
    Alert,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    InputAdornment,
    MenuItem,
    Stack,
    TextField,
} from "@mui/material";
import { api, ApiGreska, porukaGreske } from "../api";
import type { Kategorija, ProizvodRed } from "../tipovi";
import { JEDINICE_MJERE, ProizvodSema, type ProizvodUlaz } from "../../shared/proizvod";

type Props = {
    otvorena: boolean;
    proizvod: ProizvodRed | null; // proizvod koji se mijenja; null = novi proizvod
    onClose: () => void;
    onSacuvano: (poruka: string) => void;
};

// Prazna forma za novi proizvod. 0 znači "kategorija nije izabrana", NaN "cijena nije upisana".
const prazanProizvod: ProizvodUlaz = { sifra: "", naziv: "", kategorija_id: 0, jedinica_mjere: "kom", cijena: NaN };

export default function ProizvodForma({ otvorena, proizvod, onClose, onSacuvano }: Props) {
    const [kategorije, setKategorije] = useState<Kategorija[]>([]);
    const [greskaServera, setGreskaServera] = useState<string | null>(null);

    const {
        control,
        handleSubmit,
        reset,
        setError,
        formState: { isSubmitting },
    } = useForm<ProizvodUlaz>({
        resolver: zodResolver(ProizvodSema),
        mode: "onTouched",
        defaultValues: prazanProizvod,
    });

    // Kategorije za padajuću listu. Učitaju se kad se forma prvi put otvori (rijetko se mijenjaju).
    useEffect(() => {
        if (!otvorena || kategorije.length > 0) return;
        api<Kategorija[]>("/api/kategorije")
            .then(setKategorije)
            .catch((e) => setGreskaServera(`Kategorije se nisu učitale: ${porukaGreske(e)}`));
    }, [otvorena, kategorije.length]);

    // Svaki put kad se forma otvori: prazna za novi proizvod, ili popunjena proizvodom koji se mijenja.
    useEffect(() => {
        if (!otvorena) return;
        setGreskaServera(null);
        reset(
            proizvod
                ? {
                    sifra: proizvod.sifra,
                    naziv: proizvod.naziv,
                    kategorija_id: proizvod.kategorija_id,
                    jedinica_mjere: proizvod.jedinica_mjere as ProizvodUlaz["jedinica_mjere"],
                    cijena: proizvod.cijena,
                }
                : prazanProizvod,
        );
    }, [otvorena, proizvod, reset]);

    async function sacuvaj(podaci: ProizvodUlaz) {
        setGreskaServera(null);
        try {
            const odgovor = await api<{ sifra: string; naziv: string }>(
                proizvod ? `/api/proizvodi/${proizvod.id}` : "/api/proizvodi",
                { method: proizvod ? "PUT" : "POST", body: JSON.stringify(podaci) },
            );
            onSacuvano(
                proizvod ? `Izmjene proizvoda ${odgovor.sifra} su sačuvane.` : `Proizvod ${odgovor.sifra} (${odgovor.naziv}) je dodan.`,
            );
        } catch (e) {
            // Greške sa servera po poljima (npr. "šifra već postoji") idu ispod tog polja, a opšta poruka gore u crveno.
            if (e instanceof ApiGreska) {
                for (const [polje, poruka] of Object.entries(e.polja)) {
                    setError(polje as FieldPath<ProizvodUlaz>, { message: poruka });
                }
            }
            setGreskaServera(porukaGreske(e));
        }
    }

    return (
        <Dialog open={otvorena} onClose={() => !isSubmitting && onClose()} fullWidth maxWidth="sm">
            <form onSubmit={handleSubmit(sacuvaj)} noValidate>
                <DialogTitle>{proizvod ? `Izmjena proizvoda ${proizvod.sifra}` : "Novi proizvod"}</DialogTitle>

                <DialogContent dividers>
                    {greskaServera && (
                        <Alert severity="error" sx={{ mb: 2 }}>
                            {greskaServera}
                        </Alert>
                    )}

                    <Stack spacing={2}>
                        <Controller
                            name="sifra"
                            control={control}
                            render={({ field, fieldState }) => (
                                <TextField
                                    {...field}
                                    // Šifra se uvijek piše velikim slovima, pa ih pretvaramo dok korisnik kuca.
                                    onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                                    label="Šifra"
                                    required
                                    autoFocus
                                    error={!!fieldState.error}
                                    helperText={fieldState.error?.message ?? "Npr. VOD-007: velika slova, brojevi i crtica."}
                                />
                            )}
                        />
                        <Controller
                            name="naziv"
                            control={control}
                            render={({ field, fieldState }) => (
                                <TextField
                                    {...field}
                                    label="Naziv"
                                    required
                                    error={!!fieldState.error}
                                    helperText={fieldState.error?.message}
                                />
                            )}
                        />
                        <Controller
                            name="kategorija_id"
                            control={control}
                            render={({ field, fieldState }) => (
                                <TextField
                                    {...field}
                                    // 0 znači "nije izabrano", pa polje tada pokazuje prazno.
                                    value={field.value || ""}
                                    // Lista vraća tekst ("3"), a šema traži broj (3).
                                    onChange={(e) => field.onChange(Number(e.target.value))}
                                    select
                                    label="Kategorija"
                                    required
                                    error={!!fieldState.error}
                                    helperText={fieldState.error?.message}
                                >
                                    {kategorije.map((k) => (
                                        <MenuItem key={k.id} value={k.id}>
                                            {k.naziv}
                                        </MenuItem>
                                    ))}
                                </TextField>
                            )}
                        />
                        <Stack direction="row" spacing={2}>
                            <Controller
                                name="jedinica_mjere"
                                control={control}
                                render={({ field, fieldState }) => (
                                    <TextField
                                        {...field}
                                        select
                                        label="Jedinica mjere"
                                        required
                                        sx={{ flex: 1 }}
                                        error={!!fieldState.error}
                                        helperText={fieldState.error?.message}
                                    >
                                        {JEDINICE_MJERE.map((j) => (
                                            <MenuItem key={j} value={j}>
                                                {j}
                                            </MenuItem>
                                        ))}
                                    </TextField>
                                )}
                            />
                            <Controller
                                name="cijena"
                                control={control}
                                render={({ field, fieldState }) => (
                                    <TextField
                                        name={field.name}
                                        inputRef={field.ref}
                                        onBlur={field.onBlur}
                                        // Isto kao cijena u formi za narudžbu: prazno polje je NaN, pa Zod javi "Upiši cijenu."
                                        value={Number.isNaN(field.value) ? "" : field.value}
                                        onChange={(e) => field.onChange(e.target.value === "" ? NaN : Number(e.target.value))}
                                        onKeyDown={(e) => {
                                            if (["e", "E", "+", "-"].includes(e.key)) e.preventDefault();
                                        }}
                                        type="number"
                                        label="Cijena"
                                        required
                                        sx={{ flex: 1 }}
                                        error={!!fieldState.error}
                                        helperText={fieldState.error?.message ?? "Nova cijena važi samo za nove narudžbe."}
                                        slotProps={{
                                            htmlInput: { step: 0.01, min: 0 },
                                            input: { endAdornment: <InputAdornment position="end">KM</InputAdornment> },
                                        }}
                                    />
                                )}
                            />
                        </Stack>
                    </Stack>
                </DialogContent>

                <DialogActions>
                    <Button onClick={onClose} disabled={isSubmitting}>
                        Odustani
                    </Button>
                    <Button type="submit" variant="contained" disabled={isSubmitting}>
                        Sačuvaj
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
}