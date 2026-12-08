// Faza 2: tabela s 10 proizvoda s najvećim prometom. Upit je u sql/top-proizvodi.sql.
import {
  Alert,
  Paper,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { formatKM } from "../format";
import { useAnalitika } from "./useAnalitika";

// Jedan red iz upita (iste kolone kao u select dijelu SQL-a).
type ProizvodPromet = { naziv: string; kategorija: string; kolicina: number; promet: number };

export default function TopProizvodi() {
  // Podatke, učitavanje i grešku daje zajednički hook.
  const { podaci, ucitava, greska } = useAnalitika<ProizvodPromet[]>("/api/analitika/top-proizvodi");

  return (
    <Paper variant="outlined" sx={{ p: 2, height: "100%" }}>
      <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, mb: 1 }}>
        Top 10 proizvoda
      </Typography>
      {greska && <Alert severity="error">Podaci se nisu učitali: {greska}</Alert>}
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>#</TableCell>
              <TableCell>Proizvod</TableCell>
              <TableCell align="right">Količina</TableCell>
              <TableCell align="right">Promet</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {ucitava && !podaci ? (
              // Prvo učitavanje: 10 sivih redova umjesto prazne tabele.
              Array.from({ length: 10 }, (_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={4}>
                    <Skeleton />
                  </TableCell>
                </TableRow>
              ))
            ) : podaci?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} align="center" sx={{ color: "text.secondary" }}>
                  Nema podataka za izabrani period.
                </TableCell>
              </TableRow>
            ) : (
              podaci?.map((p, i) => (
                <TableRow key={p.naziv}>
                  <TableCell>{i + 1}</TableCell>
                  <TableCell>
                    {p.naziv}
                    <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                      {p.kategorija}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">{p.kolicina}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                    {formatKM(p.promet)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}