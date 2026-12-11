// Dugme u koloni akcija (npr. olovka ili kanta) s oblačićem kad se pređe mišem.
// Data Grid svakom dugmetu iz getActions doda svoja svojstva (npr. touchRippleRef).
// Ova komponenta ih primi i preda dugmetu, a ne <span>-u, pa React više ne javlja upozorenje.
import { Tooltip } from "@mui/material";
import { GridActionsCellItem, type GridActionsCellItemProps } from "@mui/x-data-grid";

type Props = GridActionsCellItemProps & { oblacic: string };

export default function AkcijaSOblacicem({ oblacic, ...props }: Props) {
    return (
        <Tooltip title={oblacic}>
            {/* <span> je potreban jer isključeno (sivo) dugme ne reaguje na miš, pa oblačić ne bi radio. */}
            <span>
                <GridActionsCellItem {...props} />
            </span>
        </Tooltip>
    );
}