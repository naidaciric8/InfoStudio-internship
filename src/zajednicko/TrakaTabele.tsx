// Traka iznad svake tabele: dugmad za kolone, filter i izvoz, a skroz desno pretraga koja je uvijek otvorena.
// Ista traka se koristi na svim ekranima, da se aplikacija svugdje ponaša isto.
import { Box, InputAdornment, TextField, Tooltip } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import ViewColumnIcon from "@mui/icons-material/ViewColumn";
import FilterListIcon from "@mui/icons-material/FilterList";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import {
  ColumnsPanelTrigger,
  ExportCsv,
  FilterPanelTrigger,
  QuickFilter,
  QuickFilterClear,
  QuickFilterControl,
  Toolbar,
  ToolbarButton,
} from "@mui/x-data-grid";

// Traka dobija ime fajla za izvoz tabele (slotProps.toolbar). Ovo kaže TypeScriptu da taj prop postoji.
declare module "@mui/x-data-grid" {
  interface ToolbarPropsOverrides {
    imeFajla?: string;
  }
}

// imeFajla = ime CSV fajla bez .csv, npr. "narudzbe". Svaka tabela šalje svoje.
export default function TrakaTabele({ imeFajla = "tabela" }: { imeFajla?: string }) {
  return (
    <Toolbar>
      {/* Prazan prostor gura dugmad i pretragu skroz desno, gdje je bila ugrađena lupa. */}
      <Box sx={{ flex: 1 }} />

      <Tooltip title="Kolone">
        <ColumnsPanelTrigger render={<ToolbarButton />}>
          <ViewColumnIcon fontSize="small" />
        </ColumnsPanelTrigger>
      </Tooltip>
      <Tooltip title="Filter">
        <FilterPanelTrigger render={<ToolbarButton />}>
          <FilterListIcon fontSize="small" />
        </FilterPanelTrigger>
      </Tooltip>
      <Tooltip title="Preuzmi za Excel (CSV)">
        {/* utf8WithBom: Excel ispravno prikaže č, ć, š, ž. delimiter ";": naš Excel (decimalni zarez) očekuje tačku-zarez. */}
        <ExportCsv render={<ToolbarButton />} options={{ fileName: imeFajla, utf8WithBom: true, delimiter: ";" }}>
          <FileDownloadIcon fontSize="small" />
        </ExportCsv>
      </Tooltip>

      {/* expanded: polje za pretragu je uvijek otvoreno, ne skuplja se u lupu. */}
      <QuickFilter expanded>
        <QuickFilterControl
          render={({ ref, ...ostalo }) => (
            <TextField
              {...ostalo}
              inputRef={ref}
              size="small"
              placeholder="Pretraži…"
              aria-label="Pretraga"
              sx={{ width: { xs: 200, sm: 320 } }}
              slotProps={{
                ...ostalo.slotProps,
                input: {
                  ...ostalo.slotProps?.input,
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" />
                    </InputAdornment>
                  ),
                  // Krstić za brisanje pretrage, samo kad je nešto upisano.
                  endAdornment: ostalo.value ? (
                    <InputAdornment position="end">
                      <QuickFilterClear edge="end" size="small" aria-label="Obriši pretragu">
                        <CloseIcon fontSize="small" />
                      </QuickFilterClear>
                    </InputAdornment>
                  ) : null,
                },
              }}
            />
          )}
        />
      </QuickFilter>
    </Toolbar>
  );
}