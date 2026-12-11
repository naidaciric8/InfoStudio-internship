# Faza 3: prognoza prodaje po kategorijama.
# Korak 1: iz baze pročita sedmične količine po kategoriji (upit: ../sql/sedmicne-kolicine.sql).
import os
from pathlib import Path

import pandas as pd
import psycopg
from dotenv import load_dotenv

# Connection string je u .env.local u korijenu projekta, isti koji koristi server.
load_dotenv("../.env.local")


def ucitaj_sedmice() -> pd.DataFrame:
    """Pokrene SQL upit i vrati tabelu: kategorija, sedmica, kolicina."""
    upit = Path("../sql/sedmicne-kolicine.sql").read_text(encoding="utf-8")
    with psycopg.connect(os.environ["DATABASE_URL"]) as veza:
        with veza.cursor() as kursor:
            kursor.execute(upit)
            kolone = [k.name for k in kursor.description]
            redovi = kursor.fetchall()
    return pd.DataFrame(redovi, columns=kolone)


# Koliko zadnjih sedmica sakrijemo i pogađamo (test), i koliko sedmica ima godina.
TEST_SEDMICA = 12
SEDMICA_U_GODINI = 52


def jednostavna_prognoza(sedmice: pd.DataFrame) -> pd.DataFrame:
    """Zadnjih 12 sedmica pogađa kao istu sedmicu prošle godine i izmjeri grešku (MAE) po kategoriji."""
    rezultati = []
    for kategorija, niz in sedmice.groupby("kategorija"):
        kolicine = niz["kolicina"].to_numpy()  # sve sedmice te kategorije, od najstarije
        stvarno = kolicine[-TEST_SEDMICA:]  # zadnjih 12 sedmica: ono što "ne znamo"
        # Ista sedmica prošle godine: 52 sedmice prije svake od tih 12.
        prognoza = kolicine[-TEST_SEDMICA - SEDMICA_U_GODINI : -SEDMICA_U_GODINI]
        mae = abs(stvarno - prognoza).mean()  # prosječna greška u komadima po sedmici
        rezultati.append(
            {
                "kategorija": kategorija,
                "prosjek_sedmicno": round(stvarno.mean(), 1),
                "mae": round(mae, 1),
                "greska_posto": round(mae / stvarno.mean() * 100, 1),
            }
        )
    return pd.DataFrame(rezultati)


def main():
    sedmice = ucitaj_sedmice()
    print("Sedmica po kategoriji:", sedmice.groupby("kategorija").size().iloc[0])
    print()
    print(f"Jednostavna prognoza (ista sedmica prošle godine), zadnjih {TEST_SEDMICA} sedmica:")
    rezultat = jednostavna_prognoza(sedmice)
    print(rezultat.to_string(index=False))
    print()
    print("Ukupni MAE (prosjek svih kategorija):", round(rezultat["mae"].mean(), 1))


if __name__ == "__main__":
    main()
    