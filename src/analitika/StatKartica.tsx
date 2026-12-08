// Jedna KPI kartica na vrhu analitike: naslov, veliki broj, promjena u odnosu na prethodni mjesec
// i mali graf trenda. Po uzoru na kartice iz MUI Dashboard templatea.
import { Chip, Paper, Skeleton, Stack, Typography } from "@mui/material";
import { SparkLineChart } from "@mui/x-charts/SparkLineChart";

type Props = {
  naslov: string;
  vrijednost: string | null; // null = još se učitava, pa se prikaže siva traka
  opis: string; // sitni tekst ispod broja, npr. "decembar 2025., u odnosu na prethodni mjesec"
  promjena?: number | null; // u procentima; bez nje nema čipa
  trend?: number[]; // vrijednosti po mjesecima za mali graf; bez njih nema grafa
  upozorenje?: boolean; // narandžasti okvir, za karticu koja traži pažnju
};

export default function StatKartica({ naslov, vrijednost, opis, promjena, trend, upozorenje }: Props) {
  const rast = (promjena ?? 0) >= 0;

  return (
    <Paper
      variant="outlined"
      sx={{ p: 2, height: "100%", borderColor: upozorenje ? "warning.main" : undefined }}
    >
      <Typography variant="subtitle2" color="text.secondary">
        {naslov}
      </Typography>

      {vrijednost === null ? (
        <Skeleton width="60%" height={40} />
      ) : (
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
          <Typography variant="h5" component="p">
            {vrijednost}
          </Typography>
          {/* Čip promjene: zelen kad raste, crven kad pada. */}
          {promjena !== undefined && promjena !== null && (
            <Chip
              size="small"
              variant="outlined"
              color={rast ? "success" : "error"}
              label={`${rast ? "+" : "−"}${Math.abs(promjena)} %`}
            />
          )}
        </Stack>
      )}

      <Typography variant="caption" color="text.secondary">
        {opis}
      </Typography>

      {/* Mali graf (sparkline): samo linija, bez osa, da se vidi trend kroz mjesece. */}
      {trend && trend.length > 0 && <SparkLineChart data={trend} height={40} area curve="natural" />}
    </Paper>
  );
}