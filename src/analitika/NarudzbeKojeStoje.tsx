// Narudžbe koje stoje u obradi ili su poslate duže od 7 dana. Upit: sql/narudzbe-koje-stoje.sql.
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
import { formatDatum } from "../format";
import type { Status } from "../tipovi";
import StatusChip from "../narudzbe/StatusChip";
import { useAnalitika } from "./useAnalitika";

type NarudzbaKojaStoji = {
    id: number;
    broj: string;
    kupac: string;
    datum: string;
    status: Status;
    dana_ceka: number;
};

export default function NarudzbeKojeStoje() {
    // Podatke, učitavanje i grešku daje zajednički hook.
    const { podaci, ucitava, greska } = useAnalitika<NarudzbaKojaStoji[]>("/api/analitika/narudzbe-koje-stoje");

    return (
        <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
                Narudžbe koje stoje duže od 7 dana ({podaci?.length ?? 0})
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
                        {ucitava && !podaci ? (
                            // Prvo učitavanje: 5 sivih redova umjesto prazne tabele.
                            Array.from({ length: 5 }, (_, i) => (
                                <TableRow key={i}>
                                    <TableCell colSpan={5}>
                                        <Skeleton />
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : podaci?.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={5} align="center" sx={{ color: "text.secondary" }}>
                                    Nema narudžbi koje čekaju duže od 7 dana.
                                </TableCell>
                            </TableRow>
                        ) : (
                            podaci?.map((n) => (
                                <TableRow key={n.id}>
                                    <TableCell>{n.broj}</TableCell>
                                    <TableCell>{n.kupac}</TableCell>
                                    <TableCell>{formatDatum(n.datum)}</TableCell>
                                    <TableCell>
                                        <StatusChip status={n.status} />
                                    </TableCell>
                                    <TableCell align="right">{n.dana_ceka}</TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </TableContainer>
        </Paper>
    );
}