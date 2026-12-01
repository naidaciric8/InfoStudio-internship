// Faza 2: tabela s 10 kupaca s najvećim prometom. Upit je u sql/top-kupci.sql.
import { useEffect, useState } from "react";
import {
  Alert,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { api, porukaGreske } from "../api";
import { formatKM } from "../format";

// Jedan red iz upita (iste kolone kao u select dijelu SQL-a).
type KupacPromet = { naziv: string; vrsta: string; grad: string; broj_narudzbi: number; promet: number };

export default function TopKupci() {
  const [kupci, setKupci] = useState<KupacPromet[]>([]);
  const [greska, setGreska] = useState<string | null>(null);

  useEffect(() => {
    api<KupacPromet[]>("/api/analitika/top-kupci")
      .then(setKupci)
      .catch((e) => setGreska(porukaGreske(e)));
  }, []);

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
            {/* map: za svakog kupca iz liste napravi jedan red tabele. i je redni broj od 0, pa +1. */}
            {kupci.map((k, i) => (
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
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}
