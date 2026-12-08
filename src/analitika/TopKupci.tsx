// Faza 2: tabela s 10 kupaca s najvećim prometom. Upit je u sql/top-kupci.sql.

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
type KupacPromet = { naziv: string; vrsta: string; grad: string; broj_narudzbi: number; promet: number };

export default function TopKupci() {
  // Podatke, učitavanje i grešku daje zajednički hook.
  const { podaci, ucitava, greska } = useAnalitika<KupacPromet[]>("/api/analitika/top-kupci");

  return (
    <Paper sx={{ p: 2, flex: 1, minWidth: 0 }}>
      <Typography variant="h6" gutterBottom>
        Top 10 kupaca
      </Typography>
      {greska && <Alert severity="error">Podaci se nisu učitali: {greska}</Alert>}
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>#</TableCell>
              <TableCell>Kupac</TableCell>
              <TableCell>Grad</TableCell>
              <TableCell align="right">Narudžbi</TableCell>
              <TableCell align="right">Promet</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {ucitava && !podaci ? (
              // Prvo učitavanje: 10 sivih redova umjesto prazne tabele.
              Array.from({ length: 10 }, (_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={5}>
                    <Skeleton />
                  </TableCell>
                </TableRow>
              ))
            ) : podaci?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} align="center" sx={{ color: "text.secondary" }}>
                  Nema podataka za izabrani period.
                </TableCell>
              </TableRow>
            ) : (
              podaci?.map((k, i) => (
                <TableRow key={`${k.naziv}-${k.grad}`}>
                  <TableCell>{i + 1}</TableCell>
                  <TableCell>
                    {k.naziv}
                    <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                      {k.vrsta}
                    </Typography>
                  </TableCell>
                  <TableCell>{k.grad}</TableCell>
                  <TableCell align="right">{k.broj_narudzbi}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                    {formatKM(k.promet)}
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
