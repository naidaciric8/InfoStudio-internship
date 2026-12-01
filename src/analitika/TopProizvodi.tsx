// Faza 2: tabela s 10 proizvoda s najvećim prometom. Upit je u sql/top-proizvodi.sql.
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
type ProizvodPromet = { naziv: string; kategorija: string; kolicina: number; promet: number };

export default function TopProizvodi() {
  const [proizvodi, setProizvodi] = useState<ProizvodPromet[]>([]);
  const [greska, setGreska] = useState<string | null>(null);

  useEffect(() => {
    api<ProizvodPromet[]>("/api/analitika/top-proizvodi")
      .then(setProizvodi)
      .catch((e) => setGreska(porukaGreske(e)));
  }, []);

  return (
    <Paper sx={{ p: 2, flex: 1, minWidth: 0 }}>
      <Typography variant="h6" gutterBottom>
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
            {proizvodi.map((p, i) => (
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
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}
