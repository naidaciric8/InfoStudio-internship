// Jedan podatak u detaljima: mali sivi naziv iznad, vrijednost ispod (npr. "Grad" / "Sarajevo").
// Koriste ga detalji narudžbe, kupca i proizvoda, da svi izgledaju isto.
import { Box, Typography } from "@mui/material";

type Props = { naziv: string; vrijednost: string; dodatno?: string };

export default function Podatak({ naziv, vrijednost, dodatno }: Props) {
    return (
        <Box>
            <Typography variant="caption" color="text.secondary">
                {naziv}
            </Typography>
            <Typography variant="body1" sx={{ fontWeight: 500 }}>
                {vrijednost}
            </Typography>
            {dodatno && (
                <Typography variant="body2" color="text.secondary">
                    {dodatno}
                </Typography>
            )}
        </Box>
    );
}
