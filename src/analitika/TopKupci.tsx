// Faza 2: tabela s 10 kupaca s najvećim prometom. Upit je u sql/top-kupci.sql.
import { useState } from "react";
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
import { formatKM, VRSTA_KUPCA_NAZIV } from "../format";
import type { VrstaKupca } from "../tipovi";
import { useAnalitika } from "./useAnalitika";
import DetaljiKupca from "../sifarnici/DetaljiKupca";

// Jedan red iz upita (iste kolone kao u select dijelu SQL-a).
type KupacPromet = { id: number; naziv: string; vrsta: VrstaKupca; grad: string; broj_narudzbi: number; promet: number };

export default function TopKupci() {
  // Podatke, učitavanje i grešku daje zajednički hook.
  const { podaci, ucitava, greska } = useAnalitika<KupacPromet[]>("/api/analitika/top-kupci");
  const [odabraniId, setOdabraniId] = useState<number | null>(null); // kupac čiji su detalji otvoreni

  return (
    <Paper variant="outlined" sx={{ p: 2, height: "100%" }}>
      <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, mb: 1 }}>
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
                // Klik na kupca otvara njegove detalje i narudžbe, isti dijalog kao na ekranu Kupci.
                <TableRow key={k.id} hover onClick={() => setOdabraniId(k.id)} sx={{ cursor: "pointer" }}>
                  <TableCell>{i + 1}</TableCell>
                  <TableCell>
                    {k.naziv}
                    <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
                      {VRSTA_KUPCA_NAZIV[k.vrsta]}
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

      {/* Bez onIzmijeni: ovdje su detalji samo za pregled, izmjena je na ekranu Kupci. */}
      <DetaljiKupca id={odabraniId} onClose={() => setOdabraniId(null)} />
    </Paper>
  );
}