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

export default function TrakaTabele() {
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
      <Tooltip title="Preuzmi kao CSV">
        <ExportCsv render={<ToolbarButton />}>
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