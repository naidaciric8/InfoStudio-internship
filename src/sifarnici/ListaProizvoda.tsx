// Šifarnik proizvoda: svi proizvodi (i neaktivni) u Data Gridu, sa sortiranjem, filterom i pretragom.
// Isti obrazac kao ListaKupaca: klik na red otvara detalje, "Novi proizvod" i olovka otvaraju ProizvodForma,
// a drugo dugme deaktivira proizvod.
import { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Chip, Paper, Snackbar, Stack, Tooltip, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/EditOutlined";
import BlockIcon from "@mui/icons-material/Block";
import CheckCircleIcon from "@mui/icons-material/CheckCircleOutlined";
import { DataGrid, GridActionsCellItem, type GridColDef } from "@mui/x-data-grid";
import { api, porukaGreske } from "../api";
import { formatKM } from "../format";
import type { ProizvodRed } from "../tipovi";
import ProizvodForma from "./ProizvodForma";
import TrakaTabele from "../zajednicko/TrakaTabele";
import DetaljiProizvoda from "./DetaljiProizvoda";
import AktivanIzbor from "../zajednicko/AktivanIzbor";

// Širine su odabrane tako da sve kolone, i dugmad na kraju, stanu na laptop bez pomjeranja tabele udesno.
const kolone: GridColDef<ProizvodRed>[] = [
    { field: "sifra", headerName: "Šifra", width: 100 },
    { field: "naziv", headerName: "Naziv", flex: 1, minWidth: 200 },
    { field: "kategorija", headerName: "Kategorija", width: 170 },
    { field: "jedinica_mjere", headerName: "Jed.", width: 70 },
    {
        field: "cijena",
        headerName: "Cijena",
        type: "number", // sortira se kao broj, a prikazuje kao "2,50 KM"
        width: 110,
        valueFormatter: (v: number) => formatKM(v),
    },
    { field: "broj_stavki", headerName: "U narudžbama", type: "number", width: 120 },
    {
        field: "aktivan",
        headerName: "Status",
        type: "boolean", // filter nudi da/ne, a ćelija pokazuje čip umjesto kvačice
        width: 110,
        editable: true, // dvoklik otvara padajuću listu Aktivan / Neaktivan (isto kao status u listi narudžbi)
        renderEditCell: (p) => <AktivanIzbor {...p} />,
        renderCell: ({ value }) =>
            value ? (
                <Chip label="Aktivan" color="success" size="small" variant="outlined" />
            ) : (
                <Chip label="Neaktivan" size="small" />
            ),
    },
];

export default function ListaProizvoda() {
    const [proizvodi, setProizvodi] = useState<ProizvodRed[]>([]);
    const [ucitava, setUcitava] = useState(true);
    const [greska, setGreska] = useState<string | null>(null);
    const [odabraniId, setOdabraniId] = useState<number | null>(null); // proizvod čiji su detalji otvoreni (null = zatvoreno)

    // Forma: da li je otvorena i koji proizvod se mijenja. Poruka: tekst dole na ekranu i da li je greška (crvena).
    const [formaOtvorena, setFormaOtvorena] = useState(false);
    const [proizvodZaIzmjenu, setProizvodZaIzmjenu] = useState<ProizvodRed | null>(null); // null = novi proizvod
    const [poruka, setPoruka] = useState<{ tekst: string; greska: boolean } | null>(null);
    const javi = (tekst: string, greska = false) => setPoruka({ tekst, greska });

    const ucitaj = useCallback(async () => {
        setUcitava(true);
        setGreska(null);
        try {
            setProizvodi(await api<ProizvodRed[]>("/api/proizvodi/svi"));
        } catch (e) {
            setGreska(porukaGreske(e));
        } finally {
            setUcitava(false);
        }
    }, []);

    useEffect(() => {
        ucitaj();
    }, [ucitaj]);

    // Otvara formu: otvoriFormu(null) za novi proizvod, otvoriFormu(proizvod) za izmjenu tog proizvoda.
    function otvoriFormu(proizvod: ProizvodRed | null) {
        setProizvodZaIzmjenu(proizvod);
        setFormaOtvorena(true);
    }

    // Deaktivira aktivan proizvod, ili ponovo aktivira neaktivan. Ništa se ne briše, pa nema pitanja "Sigurno?".
    async function promijeniAktivan(proizvod: ProizvodRed) {
        try {
            await api(`/api/proizvodi/${proizvod.id}/aktivan`, {
                method: "PATCH",
                body: JSON.stringify({ aktivan: !proizvod.aktivan }),
            });
            javi(proizvod.aktivan ? `Proizvod ${proizvod.sifra} je deaktiviran.` : `Proizvod ${proizvod.sifra} je ponovo aktivan.`);
            ucitaj();
        } catch (e) {
            javi(`Promjena nije uspjela: ${porukaGreske(e)}`, true);
        }
    }

    // Dvoklik na status u tabeli: Data Grid pozove ovo kad korisnik izabere Aktivan ili Neaktivan.
    // Ako server odbije (baci grešku), Data Grid sam vrati staru vrijednost u ćeliju.
    async function sacuvajAktivan(novi: ProizvodRed, stari: ProizvodRed) {
        if (novi.aktivan === stari.aktivan) return stari;
        await api(`/api/proizvodi/${novi.id}/aktivan`, {
            method: "PATCH",
            body: JSON.stringify({ aktivan: novi.aktivan }),
        });
        javi(novi.aktivan ? `Proizvod ${novi.sifra} je ponovo aktivan.` : `Proizvod ${novi.sifra} je deaktiviran.`);
        ucitaj();
        return novi;
    }

    // Sve kolone + na kraju dva dugmeta: olovka (izmjena) i deaktiviraj / ponovo aktiviraj.
    const koloneSaAkcijama: GridColDef<ProizvodRed>[] = [
        ...kolone,
        {
            field: "akcije",
            type: "actions",
            headerName: "",
            width: 90,
            getActions: ({ row }) => [
                <Tooltip key="izmijeni" title="Izmijeni">
                    <GridActionsCellItem icon={<EditIcon />} label="Izmijeni" onClick={() => otvoriFormu(row)} />
                </Tooltip>,
                <Tooltip key="aktivan" title={row.aktivan ? "Deaktiviraj" : "Ponovo aktiviraj"}>
                    <GridActionsCellItem
                        icon={row.aktivan ? <BlockIcon /> : <CheckCircleIcon />}
                        label={row.aktivan ? "Deaktiviraj" : "Ponovo aktiviraj"}
                        onClick={() => promijeniAktivan(row)}
                    />
                </Tooltip>,
            ],
        },
    ];

    return (
        <>
            {/* Naslov lijevo, dugme "Novi proizvod" desno (isti raspored kao na stranicama Narudžbe i Kupci) */}
            <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={2}
                sx={{ justifyContent: "space-between", alignItems: { xs: "stretch", sm: "flex-end" }, mb: 2 }}
            >
                <Box>
                    <Typography variant="h5" component="h1">
                        Proizvodi
                    </Typography>
                    <Typography color="text.secondary">
                        {ucitava ? "Šifarnik proizvoda." : `Šifarnik proizvoda: ${proizvodi.length} proizvoda.`}
                    </Typography>
                </Box>
                <Button variant="contained" size="large" startIcon={<AddIcon />} onClick={() => otvoriFormu(null)}>
                    Novi proizvod
                </Button>
            </Stack>

            {greska && (
                <Alert
                    severity="error"
                    sx={{ mb: 2 }}
                    action={
                        <Button color="inherit" size="small" onClick={ucitaj}>
                            Pokušaj ponovo
                        </Button>
                    }
                >
                    Proizvodi se nisu učitali: {greska}
                </Alert>
            )}

            <Paper variant="outlined" sx={{ height: { xs: 560, md: "calc(100vh - 220px)" }, minHeight: 420 }}>
                <DataGrid
                    rows={proizvodi}
                    columns={koloneSaAkcijama}
                    loading={ucitava}
                    showToolbar
                    slots={{ toolbar: TrakaTabele }}
                    slotProps={{ toolbar: { imeFajla: "proizvodi" } }}
                    // Klik na red otvara detalje proizvoda, osim na dugmad i na status (status se mijenja dvoklikom).
                    onCellClick={(p) => {
                        if (p.field !== "akcije" && p.field !== "aktivan") setOdabraniId(p.row.id);
                    }}
                    processRowUpdate={sacuvajAktivan}
                    onProcessRowUpdateError={(e) => javi(`Promjena nije uspjela: ${porukaGreske(e)}`, true)}
                    initialState={{
                        sorting: { sortModel: [{ field: "naziv", sort: "asc" }] },
                        pagination: { paginationModel: { pageSize: 25 } },
                    }}
                    pageSizeOptions={[10, 25, 50, 100]}
                    sortingOrder={["asc", "desc"]}
                    ignoreDiacritics
                    disableRowSelectionOnClick
                    // Neaktivni proizvodi su blijedi, da se odmah vidi da se više ne prodaju.
                    getRowClassName={(p) => (p.row.aktivan ? "" : "neaktivan")}
                    sx={{ "& .neaktivan": { color: "text.disabled" } }}
                />
            </Paper>

            <Box sx={{ mt: 1 }}>
                <Typography variant="caption" color="text.secondary">
                    Klikni na proizvod da vidiš detalje i narudžbe u kojima se pojavljuje. Dvoklik na status ga mijenja, a olovka otvara izmjenu.
                </Typography>
            </Box>

            {/* Detalji proizvoda: otvara ih klik na red. Izmijeni zatvori detalje i otvori formu, kao kod kupaca. */}
            <DetaljiProizvoda
                id={odabraniId}
                onClose={() => setOdabraniId(null)}
                onIzmijeni={(id) => {
                    setOdabraniId(null);
                    const proizvod = proizvodi.find((p) => p.id === id);
                    if (proizvod) otvoriFormu(proizvod);
                }}
            />

            {/* Ista forma za novi proizvod i za izmjenu. Poslije snimanja se tabela ponovo učita. */}
            <ProizvodForma
                otvorena={formaOtvorena}
                proizvod={proizvodZaIzmjenu}
                onClose={() => setFormaOtvorena(false)}
                onSacuvano={(tekst) => {
                    setFormaOtvorena(false);
                    javi(tekst);
                    ucitaj(); // novi ili izmijenjeni proizvod se odmah vidi u tabeli
                }}
            />

            {/* Poruka dole na ekranu: zelena za uspjeh, crvena za grešku. Nestane sama za 5 sekundi. */}
            <Snackbar
                open={poruka !== null}
                autoHideDuration={5000}
                onClose={() => setPoruka(null)}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
            >
                <Alert
                    severity={poruka?.greska ? "error" : "success"}
                    variant="filled"
                    onClose={() => setPoruka(null)}
                    sx={{ width: "100%" }}
                >
                    {poruka?.tekst}
                </Alert>
            </Snackbar>
        </>
    );
}