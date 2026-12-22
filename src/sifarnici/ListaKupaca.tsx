// Šifarnik kupaca: svi kupci u Data Gridu, sa sortiranjem, filterom i pretragom.
// Klik na red otvara detalje kupca. Dugme "Novi kupac" i olovka u redu otvaraju istu formu (KupacForma),
// a drugo dugme u redu deaktivira kupca.
import { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Chip, Paper, Snackbar, Stack, Tooltip, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/EditOutlined";
import BlockIcon from "@mui/icons-material/Block";
import CheckCircleIcon from "@mui/icons-material/CheckCircleOutlined";
import { DataGrid, GridActionsCellItem, type GridColDef } from "@mui/x-data-grid";
import { api, porukaGreske } from "../api";
import { formatDatum, uDate, VRSTA_KUPCA_NAZIV } from "../format";
import { VRSTE_KUPCA, type KupacRed } from "../tipovi";
import KupacForma from "./KupacForma";
import TrakaTabele from "../zajednicko/TrakaTabele";
import DetaljiKupca from "./DetaljiKupca";
import AktivanIzbor from "../zajednicko/AktivanIzbor";

// Širine su odabrane tako da sve kolone, i dugmad na kraju, stanu na laptop bez pomjeranja tabele udesno.
const kolone: GridColDef<KupacRed>[] = [
  { field: "sifra", headerName: "Šifra", width: 90 },
  { field: "naziv", headerName: "Naziv", flex: 1, minWidth: 160 },
  {
    field: "vrsta",
    headerName: "Vrsta",
    type: "singleSelect", // filter nudi izbor od pet vrsta, a ćelija pokazuje naziv (Kafić, ne KAFIC)
    width: 120,
    valueOptions: VRSTE_KUPCA.map((v) => ({ value: v, label: VRSTA_KUPCA_NAZIV[v] })),
  },
  { field: "grad", headerName: "Grad", width: 120 },
  { field: "email", headerName: "Email", flex: 1, minWidth: 170, valueFormatter: (v: string | null) => v ?? "—" },
  {
    field: "kreiran",
    headerName: "Kupac od",
    type: "date",
    width: 110,
    // Isto kao datum u listi narudžbi: sortira se po Date, a prikazuje naš format.
    valueGetter: (vrijednost: string) => uDate(vrijednost),
    valueFormatter: (_v, red) => formatDatum(red.kreiran),
  },
  { field: "broj_narudzbi", headerName: "Narudžbi", type: "number", width: 90 },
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

export default function ListaKupaca() {
  const [kupci, setKupci] = useState<KupacRed[]>([]);
  const [ucitava, setUcitava] = useState(true);
  const [greska, setGreska] = useState<string | null>(null);
  const [odabraniId, setOdabraniId] = useState<number | null>(null); // kupac čiji su detalji otvoreni (null = zatvoreno)

  // Forma: da li je otvorena i koji kupac se mijenja. Poruka: tekst dole na ekranu i da li je greška (crvena).
  const [formaOtvorena, setFormaOtvorena] = useState(false);
  const [kupacZaIzmjenu, setKupacZaIzmjenu] = useState<KupacRed | null>(null); // null = novi kupac
  const [poruka, setPoruka] = useState<{ tekst: string; greska: boolean } | null>(null);
  const javi = (tekst: string, greska = false) => setPoruka({ tekst, greska });

  const ucitaj = useCallback(async () => {
    setUcitava(true);
    setGreska(null);
    try {
      setKupci(await api<KupacRed[]>("/api/kupci"));
    } catch (e) {
      setGreska(porukaGreske(e));
    } finally {
      setUcitava(false);
    }
  }, []);

  useEffect(() => {
    ucitaj();
  }, [ucitaj]);

  // Otvara formu: otvoriFormu(null) za novog kupca, otvoriFormu(kupac) za izmjenu tog kupca.
  function otvoriFormu(kupac: KupacRed | null) {
    setKupacZaIzmjenu(kupac);
    setFormaOtvorena(true);
  }

  // Deaktivira aktivnog kupca, ili ponovo aktivira neaktivnog. Ništa se ne briše, pa nema pitanja "Sigurno?".
  async function promijeniAktivan(kupac: KupacRed) {
    try {
      await api(`/api/kupci/${kupac.id}/aktivan`, {
        method: "PATCH",
        body: JSON.stringify({ aktivan: !kupac.aktivan }),
      });
      javi(kupac.aktivan ? `Kupac ${kupac.naziv} je deaktiviran.` : `Kupac ${kupac.naziv} je ponovo aktivan.`);
      ucitaj();
    } catch (e) {
      javi(`Promjena nije uspjela: ${porukaGreske(e)}`, true);
    }
  }

  // Dvoklik na status u tabeli: Data Grid pozove ovo kad korisnik izabere Aktivan ili Neaktivan.
  // Ako server odbije (baci grešku), Data Grid sam vrati staru vrijednost u ćeliju.
  async function sacuvajAktivan(novi: KupacRed, stari: KupacRed) {
    if (novi.aktivan === stari.aktivan) return stari;
    await api(`/api/kupci/${novi.id}/aktivan`, {
      method: "PATCH",
      body: JSON.stringify({ aktivan: novi.aktivan }),
    });
    javi(novi.aktivan ? `Kupac ${novi.naziv} je ponovo aktivan.` : `Kupac ${novi.naziv} je deaktiviran.`);
    ucitaj();
    return novi;
  }

  // Sve kolone + na kraju dva dugmeta: olovka (izmjena) i deaktiviraj / ponovo aktiviraj.
  const koloneSaAkcijama: GridColDef<KupacRed>[] = [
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
      {/* Naslov lijevo, dugme "Novi kupac" desno (isti raspored kao na stranici Narudžbe) */}
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        sx={{ justifyContent: "space-between", alignItems: { xs: "stretch", sm: "flex-end" }, mb: 2 }}
      >
        <Box>
          <Typography variant="h5" component="h1">
            Kupci
          </Typography>
          <Typography color="text.secondary">
            {ucitava ? "Šifarnik kupaca." : `Šifarnik kupaca: ${kupci.length} kupaca.`}
          </Typography>
        </Box>
        <Button variant="contained" size="large" startIcon={<AddIcon />} onClick={() => otvoriFormu(null)}>
          Novi kupac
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
          Kupci se nisu učitali: {greska}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ height: { xs: 560, md: "calc(100vh - 220px)" }, minHeight: 420 }}>
        <DataGrid
          rows={kupci}
          columns={koloneSaAkcijama}
          loading={ucitava}
          showToolbar
          slots={{ toolbar: TrakaTabele }}
          slotProps={{ toolbar: { imeFajla: "kupci" } }}
          // Klik na red otvara detalje kupca, osim na dugmad i na status (status se mijenja dvoklikom).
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
          // Neaktivni kupci su blijedi, da se odmah vidi da se više ne koriste.
          getRowClassName={(p) => (p.row.aktivan ? "" : "neaktivan")}
          sx={{ "& .neaktivan": { color: "text.disabled" } }}
        />
      </Paper>

      <Box sx={{ mt: 1 }}>
        <Typography variant="caption" color="text.secondary">
          Klikni na kupca da vidiš detalje i njegove narudžbe. Dvoklik na status ga mijenja, a olovka otvara izmjenu.
        </Typography>
      </Box>

      {/* Detalji kupca: otvara ih klik na red. Izmijeni zatvori detalje i otvori formu, kao kod narudžbi. */}
      <DetaljiKupca
        id={odabraniId}
        onClose={() => setOdabraniId(null)}
        onIzmijeni={(id) => {
          setOdabraniId(null);
          const kupac = kupci.find((k) => k.id === id);
          if (kupac) otvoriFormu(kupac);
        }}
      />

      {/* Ista forma za novog kupca i za izmjenu. Poslije snimanja se tabela ponovo učita. */}
      <KupacForma
        otvorena={formaOtvorena}
        kupac={kupacZaIzmjenu}
        onClose={() => setFormaOtvorena(false)}
        onSacuvano={(tekst) => {
          setFormaOtvorena(false);
          javi(tekst);
          ucitaj(); // novi ili izmijenjeni kupac se odmah vidi u tabeli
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