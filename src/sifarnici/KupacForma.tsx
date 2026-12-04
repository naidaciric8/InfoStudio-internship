// Forma za novog kupca i za izmjenu postojećeg (ista forma), u dijalogu.
// Provjera: ista Zod šema kao na serveru (shared/kupac.ts).
// Novi kupac: POST /api/kupci. Izmjena: forma se popuni kupcem i šalje PUT /api/kupci/:id.
import { useEffect, useState } from "react";
import { Controller, useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from "@mui/material";
import { api, ApiGreska, porukaGreske } from "../api";
import { VRSTA_KUPCA_NAZIV } from "../format";
import type { KupacRed } from "../tipovi";
import { KupacSema, VRSTE_KUPCA, type KupacUlaz } from "../../shared/kupac";

type Props = {
  otvorena: boolean;
  kupac: KupacRed | null; // kupac koji se mijenja; null = novi kupac
  onClose: () => void;
  onSacuvano: (poruka: string) => void;
};

// Prazna forma za novog kupca. Vrsta je prazna, da je korisnik mora izabrati.
const prazanKupac: KupacUlaz = { naziv: "", vrsta: "" as KupacUlaz["vrsta"], grad: "", email: "" };

export default function KupacForma({ otvorena, kupac, onClose, onSacuvano }: Props) {
  const [greskaServera, setGreskaServera] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    setError,
    formState: { isSubmitting },
  } = useForm<KupacUlaz>({
    resolver: zodResolver(KupacSema),
    mode: "onTouched",
    defaultValues: prazanKupac,
  });

  // Svaki put kad se forma otvori: prazna za novog kupca, ili popunjena kupcem koji se mijenja.
  useEffect(() => {
    if (!otvorena) return;
    setGreskaServera(null);
    reset(
      kupac
        ? { naziv: kupac.naziv, vrsta: kupac.vrsta, grad: kupac.grad, email: kupac.email ?? "" }
        : prazanKupac,
    );
  }, [otvorena, kupac, reset]);

  async function sacuvaj(podaci: KupacUlaz) {
    setGreskaServera(null);
    try {
      const odgovor = await api<{ sifra: string; naziv: string }>(
        kupac ? `/api/kupci/${kupac.id}` : "/api/kupci",
        { method: kupac ? "PUT" : "POST", body: JSON.stringify(podaci) },
      );
      onSacuvano(kupac ? `Izmjene kupca ${odgovor.naziv} su sačuvane.` : `Kupac ${odgovor.naziv} (${odgovor.sifra}) je dodan.`);
    } catch (e) {
      // Greške sa servera po poljima idu ispod tog polja, a opšta poruka gore u crveno.
      if (e instanceof ApiGreska) {
        for (const [polje, poruka] of Object.entries(e.polja)) {
          setError(polje as FieldPath<KupacUlaz>, { message: poruka });
        }
      }
      setGreskaServera(porukaGreske(e));
    }
  }

  return (
    <Dialog open={otvorena} onClose={() => !isSubmitting && onClose()} fullWidth maxWidth="sm">
      <form onSubmit={handleSubmit(sacuvaj)} noValidate>
        <DialogTitle>{kupac ? `Izmjena kupca ${kupac.sifra}` : "Novi kupac"}</DialogTitle>

        <DialogContent dividers>
          {greskaServera && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {greskaServera}
            </Alert>
          )}

          <Stack spacing={2}>
            <Controller
              name="naziv"
              control={control}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  label="Naziv"
                  required
                  autoFocus
                  error={!!fieldState.error}
                  helperText={fieldState.error?.message}
                />
              )}
            />
            <Controller
              name="vrsta"
              control={control}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  select
                  label="Vrsta"
                  required
                  error={!!fieldState.error}
                  helperText={fieldState.error?.message}
                >
                  {VRSTE_KUPCA.map((v) => (
                    <MenuItem key={v} value={v}>
                      {VRSTA_KUPCA_NAZIV[v]}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
            <Controller
              name="grad"
              control={control}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  label="Grad"
                  required
                  error={!!fieldState.error}
                  helperText={fieldState.error?.message}
                />
              )}
            />
            <Controller
              name="email"
              control={control}
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  label="Email"
                  type="email"
                  error={!!fieldState.error}
                  helperText={fieldState.error?.message ?? "Nije obavezno."}
                />
              )}
            />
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
