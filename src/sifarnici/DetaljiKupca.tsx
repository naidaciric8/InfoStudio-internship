// Dijalog s detaljima jednog kupca: osnovni podaci, promet i sve njegove narudžbe.
// Podatke učitava sam, svaki put kad se otvori za nekog kupca (GET /api/kupci/:id i /api/kupci/:id/narudzbe).
import { useEffect, useState } from "react";
import {
    Alert,
    Box,
    Button,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Skeleton,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
    useMediaQuery,
    useTheme,
} from "@mui/material";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import { api, porukaGreske } from "../api";
import { formatDatum, formatKM, VRSTA_KUPCA_NAZIV } from "../format";
import type { Status, VrstaKupca } from "../tipovi";
import StatusChip from "../narudzbe/StatusChip";
import Podatak from "../zajednicko/Podatak";

// Kupac kako ga vraća GET /api/kupci/:id
type Kupac = {
    id: number;
    sifra: string;
    naziv: string;
    vrsta: VrstaKupca;
    grad: string;
    email: string | null;
    kreiran: string;
    aktivan: boolean;
};

// Jedna narudžba kupca, kako je vraća GET /api/kupci/:id/narudzbe
type NarudzbaKupca = { id: number; broj: string; datum: string; status: Status; iznos: number };

type Props = {
    id: number | null; // null = dijalog je zatvoren
    onClose: () => void;
    onIzmijeni?: (id: number) => void; // ako nije dat (npr. na analitici), dugme Izmijeni se ne prikazuje
};

export default function DetaljiKupca({ id, onClose, onIzmijeni }: Props) {
    const theme = useTheme();
    const naMobitelu = useMediaQuery(theme.breakpoints.down("sm"));

    const [kupac, setKupac] = useState<Kupac | null>(null);
    const [narudzbe, setNarudzbe] = useState<NarudzbaKupca[]>([]);
    const [greska, setGreska] = useState<string | null>(null);

    useEffect(() => {
        if (id === null) return;
        // Isto kao u detaljima narudžbe: ako se brzo otvori drugi kupac, stari zahtjevi se prekidaju.
        const kontroler = new AbortController();
        setKupac(null);
        setNarudzbe([]);
        setGreska(null);
        // Oba zahtjeva idu istovremeno, a Promise.all čeka da stignu oba.
        Promise.all([
            api<Kupac>(`/api/kupci/${id}`, { signal: kontroler.signal }),
            api<NarudzbaKupca[]>(`/api/kupci/${id}/narudzbe`, { signal: kontroler.signal }),
        ])
            .then(([k, n]) => {
                setKupac(k);
                setNarudzbe(n);
            })
            .catch((e) => {
                if (!kontroler.signal.aborted) setGreska(porukaGreske(e));
            });
        return () => kontroler.abort();
    }, [id]);

    // Promet kupca, kao u analitici: otkazane narudžbe ne ulaze.
    // Sabiramo u centima (cijeli brojevi), da izbjegnemo greške zaokruživanja (0.1 + 0.2).
    const prometCenti = narudzbe
        .filter((n) => n.status !== "OTKAZANA")
        .reduce((zbir, n) => zbir + Math.round(n.iznos * 100), 0);

    return (
        <Dialog open={id !== null} onClose={onClose} fullWidth maxWidth="md" fullScreen={naMobitelu}>
            <DialogTitle component="div">
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                    <Typography variant="h6" component="h2">
                        {kupac?.naziv ?? "Kupac"}
                    </Typography>
                    {kupac &&
                        (kupac.aktivan ? (
                            <Chip label="Aktivan" color="success" size="small" variant="outlined" />
                        ) : (
                            <Chip label="Neaktivan" size="small" />
                        ))}
                </Stack>
            </DialogTitle>

            <DialogContent dividers>
                {greska && <Alert severity="error">Detalji se nisu učitali: {greska}</Alert>}

                {/* Dok podaci ne stignu: sive trake umjesto praznog prozora. */}
                {!kupac && !greska && (
                    <Stack spacing={1}>
                        <Skeleton height={80} />
                        <Skeleton height={240} />
                    </Stack>
                )}

                {kupac && (
                    <>
                        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(3, 1fr)" }, gap: 2, mb: 3 }}>
                            <Podatak naziv="Šifra" vrijednost={kupac.sifra} />
                            <Podatak naziv="Vrsta" vrijednost={VRSTA_KUPCA_NAZIV[kupac.vrsta]} />
                            <Podatak naziv="Grad" vrijednost={kupac.grad} />
                            <Podatak naziv="Email" vrijednost={kupac.email ?? "—"} />
                            <Podatak naziv="Kupac od" vrijednost={formatDatum(kupac.kreiran)} />
                            <Podatak naziv="Promet (bez otkazanih)" vrijednost={formatKM(prometCenti / 100)} />
                        </Box>

                        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                            Narudžbe ({narudzbe.length})
                        </Typography>
                        {/* maxHeight + stickyHeader: tabela se skrola, a zaglavlje ostaje na vrhu. */}
                        <TableContainer sx={{ maxHeight: 360 }}>
                            <Table size="small" stickyHeader>
                                <TableHead>
                                    <TableRow>
                                        <TableCell>Broj</TableCell>
                                        <TableCell>Datum</TableCell>
                                        <TableCell>Status</TableCell>
                                        <TableCell align="right">Iznos</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {narudzbe.map((n) => (
                                        <TableRow key={n.id} hover>
                                            <TableCell>{n.broj}</TableCell>
                                            <TableCell>{formatDatum(n.datum)}</TableCell>
                                            <TableCell>
                                                <StatusChip status={n.status} />
                                            </TableCell>
                                            <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                                                {formatKM(n.iznos)}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                    {narudzbe.length === 0 && (
                                        <TableRow>
                                            <TableCell colSpan={4} align="center" sx={{ color: "text.secondary" }}>
                                                Kupac još nema narudžbi.
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </>
                )}
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 2, justifyContent: "space-between" }}>
                {/* Isti raspored kao u detaljima narudžbe: Izmijeni lijevo, Zatvori desno. */}
                <Box>
                    {onIzmijeni && kupac && (
                        <Button startIcon={<EditOutlinedIcon />} onClick={() => onIzmijeni(kupac.id)}>
                            Izmijeni
                        </Button>
                    )}
                </Box>
                <Button onClick={onClose}>Zatvori</Button>
            </DialogActions>
        </Dialog>
    );
}