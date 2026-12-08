// Dijalog s detaljima jednog proizvoda: osnovni podaci, prodana količina, promet
// i sve narudžbe u kojima se proizvod pojavljuje. Isti obrazac kao DetaljiKupca.
// Podatke učitava sam, svaki put kad se otvori (GET /api/proizvodi/:id i /api/proizvodi/:id/narudzbe).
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
import { formatDatum, formatKM } from "../format";
import type { ProizvodRed, Status } from "../tipovi";
import StatusChip from "../narudzbe/StatusChip";
import Podatak from "../zajednicko/Podatak";

// Jedna stavka u kojoj se proizvod pojavljuje, s podacima o narudžbi (GET /api/proizvodi/:id/narudzbe)
type StavkaProizvoda = {
    id: number; // id stavke
    narudzba_id: number;
    broj: string;
    kupac: string;
    datum: string;
    status: Status;
    kolicina: number;
    cijena_po_komadu: number;
    rabat_posto: number;
    iznos: number;
};

// Na mobitelu sakrivamo cijenu da tabela stane (isto kao u detaljima narudžbe).
const samoSiri = { display: { xs: "none", sm: "table-cell" }, whiteSpace: "nowrap" } as const;

type Props = {
    id: number | null; // null = dijalog je zatvoren
    onClose: () => void;
    onIzmijeni?: (id: number) => void; // ako nije dat (npr. na analitici), dugme Izmijeni se ne prikazuje
};

export default function DetaljiProizvoda({ id, onClose, onIzmijeni }: Props) {
    const theme = useTheme();
    const naMobitelu = useMediaQuery(theme.breakpoints.down("sm"));

    const [proizvod, setProizvod] = useState<ProizvodRed | null>(null);
    const [stavke, setStavke] = useState<StavkaProizvoda[]>([]);
    const [greska, setGreska] = useState<string | null>(null);

    useEffect(() => {
        if (id === null) return;
        const kontroler = new AbortController();
        setProizvod(null);
        setStavke([]);
        setGreska(null);
        Promise.all([
            api<ProizvodRed>(`/api/proizvodi/${id}`, { signal: kontroler.signal }),
            api<StavkaProizvoda[]>(`/api/proizvodi/${id}/narudzbe`, { signal: kontroler.signal }),
        ])
            .then(([p, s]) => {
                setProizvod(p);
                setStavke(s);
            })
            .catch((e) => {
                if (!kontroler.signal.aborted) setGreska(porukaGreske(e));
            });
        return () => kontroler.abort();
    }, [id]);

    // Prodana količina i promet, bez otkazanih narudžbi (isto pravilo kao u analitici).
    const prodane = stavke.filter((s) => s.status !== "OTKAZANA");
    const kolicina = prodane.reduce((zbir, s) => zbir + s.kolicina, 0);
    const prometCenti = prodane.reduce((zbir, s) => zbir + Math.round(s.iznos * 100), 0);

    return (
        <Dialog open={id !== null} onClose={onClose} fullWidth maxWidth="md" fullScreen={naMobitelu}>
            <DialogTitle component="div">
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                    <Typography variant="h6" component="h2">
                        {proizvod?.naziv ?? "Proizvod"}
                    </Typography>
                    {proizvod &&
                        (proizvod.aktivan ? (
                            <Chip label="Aktivan" color="success" size="small" variant="outlined" />
                        ) : (
                            <Chip label="Neaktivan" size="small" />
                        ))}
                </Stack>
            </DialogTitle>

            <DialogContent dividers>
                {greska && <Alert severity="error">Detalji se nisu učitali: {greska}</Alert>}

                {!proizvod && !greska && (
                    <Stack spacing={1}>
                        <Skeleton height={80} />
                        <Skeleton height={240} />
                    </Stack>
                )}

                {proizvod && (
                    <>
                        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(3, 1fr)" }, gap: 2, mb: 3 }}>
                            <Podatak naziv="Šifra" vrijednost={proizvod.sifra} />
                            <Podatak naziv="Kategorija" vrijednost={proizvod.kategorija} />
                            <Podatak naziv="Cijena (cjenovnik)" vrijednost={formatKM(proizvod.cijena)} dodatno={`po ${proizvod.jedinica_mjere}`} />
                            <Podatak naziv="Prodano (bez otkazanih)" vrijednost={`${kolicina} ${proizvod.jedinica_mjere}`} />
                            <Podatak naziv="Promet (bez otkazanih)" vrijednost={formatKM(prometCenti / 100)} />
                        </Box>

                        <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                            U narudžbama ({stavke.length})
                        </Typography>
                        <TableContainer sx={{ maxHeight: 360 }}>
                            <Table size="small" stickyHeader>
                                <TableHead>
                                    <TableRow>
                                        <TableCell>Broj</TableCell>
                                        <TableCell>Kupac</TableCell>
                                        <TableCell>Datum</TableCell>
                                        <TableCell>Status</TableCell>
                                        <TableCell align="right">Količina</TableCell>
                                        <TableCell align="right" sx={samoSiri}>
                                            Cijena
                                        </TableCell>
                                        <TableCell align="right">Iznos</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {stavke.map((s) => (
                                        <TableRow key={s.id} hover>
                                            <TableCell sx={{ whiteSpace: "nowrap" }}>{s.broj}</TableCell>
                                            <TableCell>{s.kupac}</TableCell>
                                            <TableCell>{formatDatum(s.datum)}</TableCell>
                                            <TableCell>
                                                <StatusChip status={s.status} />
                                            </TableCell>
                                            <TableCell align="right">{s.kolicina}</TableCell>
                                            <TableCell align="right" sx={samoSiri}>
                                                {formatKM(s.cijena_po_komadu)}
                                            </TableCell>
                                            <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                                                {formatKM(s.iznos)}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                    {stavke.length === 0 && (
                                        <TableRow>
                                            <TableCell colSpan={7} align="center" sx={{ color: "text.secondary" }}>
                                                Proizvod još nije ni u jednoj narudžbi.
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
                <Box>
                    {onIzmijeni && proizvod && (
                        <Button startIcon={<EditOutlinedIcon />} onClick={() => onIzmijeni(proizvod.id)}>
                            Izmijeni
                        </Button>
                    )}
                </Box>
                <Button onClick={onClose}>Zatvori</Button>
            </DialogActions>
        </Dialog>
    );
}