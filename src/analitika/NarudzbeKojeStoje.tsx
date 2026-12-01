// Narudžbe koje stoje u obradi ili su poslate duže od 7 dana. Upit: sql/narudzbe-koje-stoje.sql.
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
import { formatDatum } from "../format";
import type { Status } from "../tipovi";
import StatusChip from "../narudzbe/StatusChip";

type NarudzbaKojaStoji = {
    id: number;
    broj: string;
    kupac: string;
    datum: string;
    status: Status;
    dana_ceka: number;
};

export default function NarudzbeKojeStoje() {
    const [narudzbe, setNarudzbe] = useState<NarudzbaKojaStoji[]>([]);
    const [greska, setGreska] = useState<string | null>(null);

    useEffect(() => {
        api<NarudzbaKojaStoji[]>("/api/analitika/narudzbe-koje-stoje")
            .then(setNarudzbe)
            .catch((e) => setGreska(porukaGreske(e)));
    }, []);

    return (
        <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
                Narudžbe koje stoje duže od 7 dana ({narudzbe.length})
            </Typography>
            {greska && <Alert severity="error">Podaci se nisu učitali: {greska}</Alert>}
            <TableContainer>
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell>Broj</TableCell>
                            <TableCell>Kupac</TableCell>
                            <TableCell>Datum</TableCell>
                            <TableCell>Status</TableCell>
                            <TableCell align="right">Čeka (dana)</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {narudzbe.map((n) => (
                            <TableRow key={n.id}>
                                <TableCell>{n.broj}</TableCell>
                                <TableCell>{n.kupac}</TableCell>
                                <TableCell>{formatDatum(n.datum)}</TableCell>
                                <TableCell>
                                    <StatusChip status={n.status} />
                                </TableCell>
                                <TableCell align="right">{n.dana_ceka}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
        </Paper>
    );
}