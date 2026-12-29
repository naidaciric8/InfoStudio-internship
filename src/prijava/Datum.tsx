// Današnji datum kao ikonica kalendara: gore dan u sedmici, ispod veliki broj, a pod ikonicom mjesec i godina.
import { Box, Typography } from "@mui/material";
import { DANI, MJESECI_PUNI } from "../format";

export default function Datum() {
  const danas = new Date();

  return (
    <Box sx={{ textAlign: "center" }}>
      <Box
        sx={{
          width: 220,
          mx: "auto",
          borderRadius: "36px",
          overflow: "hidden",
          border: "4px solid white",
        }}
      >
        <Typography sx={{ py: 1.25, fontSize: 22, fontWeight: 600, borderBottom: "4px solid white" }}>{DANI[danas.getDay()]}</Typography>
        <Typography sx={{ pt: 1.5, pb: 2.5, fontSize: 128, fontWeight: 600, lineHeight: 1, letterSpacing: "-0.04em" }}>
          {danas.getDate()}
        </Typography>
      </Box>
      <Typography sx={{ mt: 2.5, fontSize: 24, fontWeight: 500 }}>
        {MJESECI_PUNI[danas.getMonth()]} {danas.getFullYear()}.
      </Typography>
    </Box>
  );
}
