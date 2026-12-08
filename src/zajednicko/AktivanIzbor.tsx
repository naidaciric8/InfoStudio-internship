// Padajuća lista za kolonu Status (aktivan / neaktivan) u tabeli kupaca i proizvoda.
// Otvara se dvoklikom, isto kao izbor statusa u listi narudžbi. Čim korisnik izabere,
// izmjena se završi i sačuva, bez dodatnog klika pored ćelije.
import { MenuItem, Select } from "@mui/material";
import { useGridApiContext, type GridRenderEditCellParams } from "@mui/x-data-grid";

export default function AktivanIzbor({ id, field, value }: GridRenderEditCellParams) {
    const apiRef = useGridApiContext();
    return (
        <Select
            value={value ? "da" : "ne"}
            onChange={async (e) => {
                await apiRef.current.setEditCellValue({ id, field, value: e.target.value === "da" });
                apiRef.current.stopCellEditMode({ id, field });
            }}
            size="small"
            fullWidth
            autoFocus
            defaultOpen
        >
            <MenuItem value="da">Aktivan</MenuItem>
            <MenuItem value="ne">Neaktivan</MenuItem>
        </Select>
    );
}