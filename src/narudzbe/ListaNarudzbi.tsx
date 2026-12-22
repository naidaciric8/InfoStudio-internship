// Stranica Narudžbe: sve narudžbe u Data Gridu, sa sortiranjem, filterom i brzim filterom po statusu.
// Klik na red otvara detalje.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, MenuItem, Paper, Select, Snackbar, Stack, Tooltip, Typography, useMediaQuery, useTheme } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/DeleteOutlined";
import EditIcon from "@mui/icons-material/EditOutlined";
import { DataGrid, useGridApiContext, type GridColDef, type GridColumnVisibilityModel, type GridFilterModel, type GridRenderEditCellParams } from "@mui/x-data-grid";
import { api, porukaGreske } from "../api";
import { formatDatum, formatKM, NACIN_PLACANJA_NAZIV, STATUS_NAZIV, uDate } from "../format";
import { DOZVOLJENI_PRELAZI } from "../../shared/narudzba";
import { NACINI_PLACANJA, STATUSI, type NarudzbaRed, type Status } from "../tipovi";
import DetaljiNarudzbe from "./DetaljiNarudzbe";
import NarudzbaForma from "./NarudzbaForma";
import StatusChip from "./StatusChip";
import TrakaTabele from "../zajednicko/TrakaTabele";
import AkcijaSOblacicem from "../zajednicko/AkcijaSOblacicem";

// Padajuća lista za status u tabeli (dvoklik). Čim korisnik izabere, izmjena se završi i sačuva,
// bez dodatnog klika pored ćelije. Nudi trenutni status i dozvoljene sljedeće.
function StatusIzbor({ id, field, value, row }: GridRenderEditCellParams<NarudzbaRed, Status>) {
  const apiRef = useGridApiContext();
  const opcije = [row.status, ...DOZVOLJENI_PRELAZI[row.status]];
  return (
    <Select
      value={value}
      onChange={async (e) => {
        await apiRef.current.setEditCellValue({ id, field, value: e.target.value });
        apiRef.current.stopCellEditMode({ id, field });
      }}
      size="small"
      fullWidth
      autoFocus
      defaultOpen
    >
      {opcije.map((s) => (
        <MenuItem key={s} value={s}>
          {STATUS_NAZIV[s]}
        </MenuItem>
      ))}
    </Select>
  );
}

const kolone: GridColDef<NarudzbaRed>[] = [
  { field: "broj", headerName: "Broj", width: 150 },
  { field: "kupac", headerName: "Kupac", flex: 1, minWidth: 180 },
  {
    field: "datum",
    headerName: "Datum",
    type: "date",
    width: 130,
    // Grid sortira i filtrira po Date vrijednosti, a prikazuje naš format.
    valueGetter: (vrijednost: string) => uDate(vrijednost),
    valueFormatter: (_v, red) => formatDatum(red.datum),
  },
  {
    field: "status",
    headerName: "Status",
    type: "singleSelect",
    width: 140,
    editable: true, // dvoklik otvara padajuću listu
    // Za filter (nema reda) nudi sve statuse. Za izmjenu u redu: trenutni + dozvoljeni sljedeći.
    valueOptions: ({ row }) => {
      const opcije = row ? [row.status, ...DOZVOLJENI_PRELAZI[row.status]] : [...STATUSI];
      return opcije.map((s) => ({ value: s, label: STATUS_NAZIV[s] }));
    },
    // Oblačić objašnjava status: kod Isporučene i Otkazane da se više ne mijenja, inače kako se mijenja.
    renderCell: (p) => (
      <Tooltip
        title={
          DOZVOLJENI_PRELAZI[p.row.status].length === 0
            ? `${STATUS_NAZIV[p.row.status]} narudžba se više ne može mijenjati`
            : "Dvoklik mijenja status"
        }
      >
        <span>
          <StatusChip status={p.row.status} />
        </span>
      </Tooltip>
    ),
    renderEditCell: (p) => <StatusIzbor {...p} />,
  },
  {
    field: "nacin_placanja",
    headerName: "Plaćanje",
    type: "singleSelect", // filter nudi izbor od tri vrijednosti, a ćelija pokazuje naziv (Virman, ne VIRMAN)
    width: 120,
    valueOptions: NACINI_PLACANJA.map((n) => ({ value: n, label: NACIN_PLACANJA_NAZIV[n] })),
  },
  {
    field: "iznos",
    headerName: "Iznos",
    type: "number",
    width: 140,
    valueFormatter: (v: number) => formatKM(v),
  },
  // Kolona samo za mobitel: cijela narudžba u jednoj ćeliji, u dva reda, da se vidi bez pomjeranja ulijevo.
  {
    field: "kartica",
    headerName: "Narudžbe",
    flex: 1,
    sortable: false,
    filterable: false,
    disableColumnMenu: true,
    // Tekst po kojem radi pretraga (lupa) na mobitelu.
    valueGetter: (_v, red) => `${red.broj} ${red.kupac} ${STATUS_NAZIV[red.status]} ${NACIN_PLACANJA_NAZIV[red.nacin_placanja]}`,
    renderCell: ({ row }) => (
      <Box sx={{ width: "100%", lineHeight: 1.4, py: 1 }}>
        <Stack direction="row" sx={{ justifyContent: "space-between", gap: 1 }}>
          <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
            {row.kupac}
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>
            {formatKM(row.iznos)}
          </Typography>
        </Stack>
        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", gap: 1, mt: 0.5 }}>
          <Typography variant="caption" color="text.secondary" noWrap>
            {row.broj} · {formatDatum(row.datum)} · {NACIN_PLACANJA_NAZIV[row.nacin_placanja]}
          </Typography>
          <StatusChip status={row.status} />
        </Stack>
      </Box>
    ),
  },
];

// Koje kolone se vide: na mobitelu samo "kartica", na većem ekranu sve osim nje.
const VIDLJIVOST_MOBITEL: GridColumnVisibilityModel = {
  broj: false,
  kupac: false,
  datum: false,
  status: false,
  nacin_placanja: false,
  iznos: false,
  kartica: true,
};
const VIDLJIVOST_RACUNAR: GridColumnVisibilityModel = { kartica: false };

export default function ListaNarudzbi() {
  const theme = useTheme();
  const naMobitelu = useMediaQuery(theme.breakpoints.down("sm"));
  const [vidljivost, setVidljivost] = useState<GridColumnVisibilityModel>(VIDLJIVOST_RACUNAR);
  // Kad se ekran suzi ili raširi (npr. okretanje telefona), vrati odgovarajuće kolone.
  useEffect(() => {
    setVidljivost(naMobitelu ? VIDLJIVOST_MOBITEL : VIDLJIVOST_RACUNAR);
  }, [naMobitelu]);

  const [narudzbe, setNarudzbe] = useState<NarudzbaRed[]>([]);
  const [ucitava, setUcitava] = useState(true);
  const [greska, setGreska] = useState<string | null>(null);
  const [odabranaId, setOdabranaId] = useState<number | null>(null);
  const [filter, setFilter] = useState<GridFilterModel>({ items: [] });
  const [formaOtvorena, setFormaOtvorena] = useState(false);
  const [izmjenaId, setIzmjenaId] = useState<number | null>(null); // null = forma za novu narudžbu
  const [kopijaOdId, setKopijaOdId] = useState<number | null>(null); // narudžba koja se kopira u novu
  // Poruka dole na ekranu: tekst i da li je greška (crvena) ili uspjeh (zelena).
  const [poruka, setPoruka] = useState<{ tekst: string; greska: boolean } | null>(null);
  const javi = (tekst: string, greska = false) => setPoruka({ tekst, greska });

  const ucitaj = useCallback(async () => {
    setUcitava(true);
    setGreska(null);
    try {
      setNarudzbe(await api<NarudzbaRed[]>("/api/narudzbe"));
    } catch (e) {
      setGreska(porukaGreske(e));
    } finally {
      setUcitava(false);
    }
  }, []);

  useEffect(() => {
    ucitaj();
  }, [ucitaj]);

  // Narudžba za koju je otvoreno pitanje "Sigurno obrisati?" (null = prozor zatvoren).
  const [zaBrisanje, setZaBrisanje] = useState<NarudzbaRed | null>(null);

  async function obrisi() {
    if (!zaBrisanje) return;
    try {
      await api(`/api/narudzbe/${zaBrisanje.id}`, { method: "DELETE" });
      javi(`Narudžba ${zaBrisanje.broj} je obrisana.`);
      ucitaj();
    } catch (e) {
      javi(`Brisanje nije uspjelo: ${porukaGreske(e)}`, true);
    } finally {
      setZaBrisanje(null);
    }
  }

  // Pitanje "Sigurno otkazati?": pamti narudžbu i funkciju kojom se javlja odgovor (da/ne).
  const [potvrdaOtkazivanja, setPotvrdaOtkazivanja] = useState<{
    red: NarudzbaRed;
    odgovor: (da: boolean) => void;
  } | null>(null);

  // Otvori pitanje i ČEKAJ odgovor. Vrati true (otkaži) ili false (odustani).
  function pitajZaOtkazivanje(red: NarudzbaRed) {
    return new Promise<boolean>((resolve) => setPotvrdaOtkazivanja({ red, odgovor: resolve }));
  }

  // Dvoklik na status u tabeli: Data Grid pozove ovo kad korisnik izabere novi status.
  // Ako server odbije (baci grešku), Data Grid sam vrati stari status u ćeliju.
  async function promijeniStatus(novi: NarudzbaRed, stari: NarudzbaRed) {
    if (novi.status === stari.status) return stari;
    // Otkazivanje je konačno, pa prvo pitaj. Ako korisnik odustane, status ostaje stari.
    if (novi.status === "OTKAZANA" && !(await pitajZaOtkazivanje(novi))) return stari;
    await api(`/api/narudzbe/${novi.id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: novi.status }),
    });
    javi(`Narudžba ${novi.broj} je sada: ${STATUS_NAZIV[novi.status]}.`);
    ucitaj(); // brojači po statusu i datum isporuke se osvježe
    return novi;
  }

  // Sve kolone + na kraju kolona s kantom. Kanta je aktivna samo za KREIRANA (isto pravilo kao na serveru).
  const koloneSaAkcijama = useMemo<GridColDef<NarudzbaRed>[]>(
    () => [
      ...kolone,
      {
        field: "akcije",
        type: "actions",
        headerName: "",
        width: 100,
        // Olovka i kanta, svaka s oblačićem. Kad narudžba nije kreirana, dugme je sivo i oblačić kaže zašto.
        getActions: ({ row }) => {
          const kreirana = row.status === "KREIRANA";
          return [
            <AkcijaSOblacicem
              key="izmijeni"
              oblacic={kreirana ? "Izmijeni" : "Mijenjati se mogu samo kreirane narudžbe"}
              icon={<EditIcon />}
              label="Izmijeni"
              disabled={!kreirana}
              onClick={() => {
                setIzmjenaId(row.id); // ista forma kao za novu, ali popunjena ovom narudžbom
                setKopijaOdId(null);
                setFormaOtvorena(true);
              }}
            />,
            <AkcijaSOblacicem
              key="obrisi"
              oblacic={kreirana ? "Obriši" : "Brisati se mogu samo kreirane narudžbe"}
              icon={<DeleteIcon />}
              label="Obriši"
              disabled={!kreirana}
              onClick={() => setZaBrisanje(row)}
            />,
          ];
        },
      },
    ],
    [],
  );

  // Broj narudžbi po statusu, za brojke na čipovima iznad tabele.
  const poStatusu = useMemo(() => {
    const broj = Object.fromEntries(STATUSI.map((s) => [s, 0])) as Record<Status, number>;
    for (const n of narudzbe) broj[n.status]++;
    return broj;
  }, [narudzbe]);

  // Brzi filter: čip postavlja isti filter koji bi korisnik napravio u meniju kolone Status.
  const aktivniStatus = filter.items.find((f) => f.field === "status" && f.operator === "is")?.value as
    | Status
    | undefined;

  function filtrirajStatus(status: Status | undefined) {
    const ostali = filter.items.filter((f) => f.field !== "status");
    setFilter({
      ...filter,
      items: status ? [...ostali, { field: "status", operator: "is", value: status }] : ostali,
    });
  }

  return (
    <>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        sx={{ justifyContent: "space-between", alignItems: { xs: "stretch", sm: "flex-end" }, mb: 2 }}
      >
        <Box>
          <Typography variant="h5" component="h1">
            Narudžbe
          </Typography>
          <Typography color="text.secondary">Pregled svih narudžbi kupaca.</Typography>
        </Box>
        <Button
          variant="contained"
          size="large"
          startIcon={<AddIcon />}
          onClick={() => {
            setIzmjenaId(null); // nova narudžba, ne izmjena
            setKopijaOdId(null); // i ne kopija, nego prazna forma
            setFormaOtvorena(true);
          }}
        >
          Nova narudžba
        </Button>
      </Stack>

      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mb: 2 }}>
        <Chip
          label={ucitava ? "Sve" : `Sve (${narudzbe.length})`}
          color={aktivniStatus ? "default" : "primary"}
          variant={aktivniStatus ? "outlined" : "filled"}
          onClick={() => filtrirajStatus(undefined)}
        />
        {STATUSI.map((s) => (
          <Chip
            key={s}
            label={ucitava ? STATUS_NAZIV[s] : `${STATUS_NAZIV[s]} (${poStatusu[s]})`}
            color={aktivniStatus === s ? "primary" : "default"}
            variant={aktivniStatus === s ? "filled" : "outlined"}
            onClick={() => filtrirajStatus(aktivniStatus === s ? undefined : s)}
          />
        ))}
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
          Narudžbe se nisu učitale: {greska}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ height: { xs: 560, md: "calc(100vh - 250px)" }, minHeight: 420 }}>
        <DataGrid
          rows={narudzbe}
          columns={koloneSaAkcijama}
          columnVisibilityModel={vidljivost}
          onColumnVisibilityModelChange={setVidljivost}
          rowHeight={naMobitelu ? 72 : 52}
          columnHeaderHeight={naMobitelu ? 0 : 56}
          loading={ucitava}
          showToolbar
          slots={{ toolbar: TrakaTabele }}
          slotProps={{ toolbar: { imeFajla: "narudzbe" } }}
          filterModel={filter}
          onFilterModelChange={setFilter}
          // Klik na red otvara detalje, osim na kantu i na status (status se mijenja dvoklikom).
          onCellClick={(p) => {
            if (p.field !== "akcije" && p.field !== "status") setOdabranaId(p.row.id);
          }}
          // Status se može mijenjati samo ako iz njega postoji dozvoljen prelaz (npr. ne iz Isporučena).
          isCellEditable={(p) => DOZVOLJENI_PRELAZI[p.row.status as Status].length > 0}
          processRowUpdate={promijeniStatus}
          onProcessRowUpdateError={(e) => javi(`Status nije promijenjen: ${porukaGreske(e)}`, true)}
          initialState={{
            sorting: { sortModel: [{ field: "datum", sort: "desc" }] },
            pagination: { paginationModel: { pageSize: 25 } },
          }}
          pageSizeOptions={[10, 25, 50, 100]}
          // Klik na zaglavlje mijenja samo uzlazno ↔ silazno. Bez ovoga treći klik poništi sortiranje.
          sortingOrder={["asc", "desc"]}
          // Pretraga i filter ne gledaju kvačice: "kafic" nađe "Kafić", "cokolada" nađe "Čokolada".
          ignoreDiacritics
          disableRowSelectionOnClick
        />
      </Paper>

      <Box sx={{ mt: 1 }}>
        <Typography variant="caption" color="text.secondary">
          Klikni na narudžbu da vidiš detalje i stavke. Dvoklik na status ga mijenja, olovka otvara izmjenu, a kanta briše kreiranu narudžbu.
        </Typography>
      </Box>

      <DetaljiNarudzbe
        id={odabranaId}
        onClose={() => setOdabranaId(null)}
        onObrisano={(broj) => {
          setOdabranaId(null);
          javi(`Narudžba ${broj} je obrisana.`);
          ucitaj(); // obrisana narudžba odmah nestaje iz liste
        }}
        onStatusPromijenjen={(broj, status) => {
          javi(`Narudžba ${broj} je sada: ${STATUS_NAZIV[status]}.`);
          ucitaj(); // lista i brojači po statusu odmah pokazuju novi status
        }}
        onIzmijeni={(id) => {
          setOdabranaId(null); // zatvori detalje
          setIzmjenaId(id); // ista forma kao za novu, ali popunjena ovom narudžbom
          setKopijaOdId(null);
          setFormaOtvorena(true);
        }}
        onKopiraj={(id) => {
          setOdabranaId(null); // zatvori detalje
          setIzmjenaId(null); // sprema se kao NOVA narudžba
          setKopijaOdId(id); // forma se popuni kupcem i stavkama ove narudžbe
          setFormaOtvorena(true);
        }}
      />

      <NarudzbaForma
        otvorena={formaOtvorena}
        izmjenaId={izmjenaId}
        kopijaOdId={kopijaOdId}
        onClose={() => setFormaOtvorena(false)}
        onSacuvano={(broj) => {
          setFormaOtvorena(false);
          javi(izmjenaId ? `Izmjene narudžbe ${broj} su sačuvane.` : `Narudžba ${broj} je sačuvana.`);
          ucitaj(); // nova ili izmijenjena narudžba se odmah vidi u listi
        }}
      />

      <Dialog open={zaBrisanje !== null} onClose={() => setZaBrisanje(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Obrisati narudžbu?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Narudžba {zaBrisanje?.broj} ({zaBrisanje?.kupac}) bit će trajno obrisana.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setZaBrisanje(null)}>Odustani</Button>
          <Button color="error" variant="contained" onClick={obrisi}>
            Obriši
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={potvrdaOtkazivanja !== null}
        onClose={() => {
          potvrdaOtkazivanja?.odgovor(false);
          setPotvrdaOtkazivanja(null);
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Otkazati narudžbu?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Narudžba {potvrdaOtkazivanja?.red.broj} ({potvrdaOtkazivanja?.red.kupac}) bit će otkazana. Ovo se ne
            može poništiti.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              potvrdaOtkazivanja?.odgovor(false);
              setPotvrdaOtkazivanja(null);
            }}
          >
            Ne
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => {
              potvrdaOtkazivanja?.odgovor(true);
              setPotvrdaOtkazivanja(null);
            }}
          >
            Da, otkaži
          </Button>
        </DialogActions>
      </Dialog>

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
