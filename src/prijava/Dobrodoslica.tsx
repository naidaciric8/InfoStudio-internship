// Kratka dobrodošlica poslije prijave: plava strana se raširi, pokaže ime i današnji dan, pa se podigne.
import { Box, keyframes, Typography } from "@mui/material";
import { formatDan } from "../format";

type Props = { ime: string; onKraj: () => void };

// Počinje od 42%, koliko je široka plava strana na ekranu za prijavu.
const zavjesa = keyframes`
  0%   { width: 42%; transform: translateY(0); }
  25%  { width: 100%; transform: translateY(0); }
  72%  { width: 100%; transform: translateY(0); }
  100% { width: 100%; transform: translateY(-100%); }
`;

export default function Dobrodoslica({ ime, onKraj }: Props) {
    return (
        <Box
            onAnimationEnd={onKraj}
            sx={{
                position: "fixed",
                top: 0,
                left: 0,
                width: "100%",
                height: "100vh",
                zIndex: 2000,
                display: "grid",
                placeContent: "center",
                textAlign: "center",
                overflow: "hidden",
                bgcolor: "primary.main",
                color: "primary.contrastText",
                animation: `${zavjesa} 1.5s ease-in-out forwards`,
            }}
        >
            <Typography variant="h4" component="p" sx={{ fontWeight: 700 }}>
                Dobro došli, {ime}
            </Typography>
            <Typography sx={{ mt: 1, opacity: 0.8 }}>{formatDan(new Date())}</Typography>
        </Box>
    );
} 