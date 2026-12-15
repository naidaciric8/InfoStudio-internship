# Faza 3: prognoza prodaje po kategorijama.
# Korak 1: iz baze pročita sedmične količine po kategoriji (upit: ../sql/sedmicne-kolicine.sql).
# Korak 2: jednostavna prognoza (ista sedmica prošle godine) i njena greška (MAE).
# Korak 3: ista provjera s AI modelom Chronos-2, pa poređenje.
import os
from pathlib import Path

import pandas as pd
import psycopg
from chronos import Chronos2Pipeline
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


def chronos_prognoza(sedmice: pd.DataFrame) -> pd.DataFrame:
    """Istih 12 sedmica pogađa s Chronos-2 i izmjeri grešku (MAE) po kategoriji."""
    # Model se preuzme pri prvom pokretanju (oko pola GB), poslije se čita s diska.
    model = Chronos2Pipeline.from_pretrained("amazon/chronos-2", device_map="cpu")

    # Chronos traži tri kolone: koja serija (id), kada (timestamp) i koliko (target).
    podaci = pd.DataFrame(
        {
            "id": sedmice["kategorija"],
            "timestamp": pd.to_datetime(sedmice["sedmica"]),
            "target": sedmice["kolicina"].astype(float),
        }
    )

    # Modelu damo sve OSIM zadnjih 12 sedmica. Te sedmice "ne zna".
    poznato = podaci.groupby("id").head(-TEST_SEDMICA)
    stvarno = podaci.groupby("id").tail(TEST_SEDMICA)

    # Model pogađa 12 sedmica unaprijed, uz p10 i p90 (raspon).
    prognoza = model.predict_df(
        poznato,
        prediction_length=TEST_SEDMICA,
        quantile_levels=[0.1, 0.5, 0.9],
        id_column="id",
        timestamp_column="timestamp",
        target="target",
    )

    # Ako je timestamp postao indeks tabele, vratimo ga u običnu kolonu.
    if "timestamp" not in prognoza.columns:
        prognoza = prognoza.reset_index()

    # Spojimo prognozu sa stvarnim brojevima, sedmicu po sedmicu.
    spojeno = stvarno.merge(prognoza, on=["id", "timestamp"])

    rezultati = []
    for kategorija, niz in spojeno.groupby("id"):
        greske = abs(niz["target"] - niz["predictions"])
        # Koliko je stvarnih sedmica upalo u raspon p10–p90 (očekujemo oko 80 %).
        u_rasponu = ((niz["target"] >= niz["0.1"]) & (niz["target"] <= niz["0.9"])).mean()
        rezultati.append(
            {
                "kategorija": kategorija,
                "mae_chronos": round(greske.mean(), 1),
                "u_rasponu_posto": round(u_rasponu * 100),
            }
        )
    return pd.DataFrame(rezultati)


# Koliko sedmica unaprijed prognoziramo.
BUDUCE_SEDMICA = 8


def prognoza_unaprijed(sedmice: pd.DataFrame) -> pd.DataFrame:
    """Prognoza za narednih 8 sedmica, iz SVIH sedmica koje imamo."""
    model = Chronos2Pipeline.from_pretrained("amazon/chronos-2", device_map="cpu")
    podaci = pd.DataFrame(
        {
            "id": sedmice["kategorija"],
            "timestamp": pd.to_datetime(sedmice["sedmica"]),
            "target": sedmice["kolicina"].astype(float),
        }
    )
    # Ovaj put model vidi sve, i pogađa sedmice koje još nisu bile.
    prognoza = model.predict_df(
        podaci,
        prediction_length=BUDUCE_SEDMICA,
        quantile_levels=[0.1, 0.5, 0.9],
        id_column="id",
        timestamp_column="timestamp",
        target="target",
    )
    if "timestamp" not in prognoza.columns:
        prognoza = prognoza.reset_index()
    return prognoza


def upisi_prognozu(prognoza: pd.DataFrame) -> None:
    """Obriše staru prognozu i upiše novu u tabelu prognoze, sve u jednoj transakciji."""
    with psycopg.connect(os.environ["DATABASE_URL"]) as veza:
        with veza.cursor() as kursor:
            kursor.execute("delete from prognoze")
            for _, red in prognoza.iterrows():
                # Količina ne može biti ispod nule, pa negativnu prognozu stavimo na 0.
                kursor.execute(
                    """
                    insert into prognoze (kategorija_id, sedmica, srednja, p10, p90)
                    select k.id, %s, %s, %s, %s from kategorije k where k.naziv = %s
                    """,
                    (
                        red["timestamp"].date(),
                        round(max(red["predictions"], 0), 1),
                        round(max(red["0.1"], 0), 1),
                        round(max(red["0.9"], 0), 1),
                        red["id"],
                    ),
                )
    # Kad "with" završi bez greške, psycopg sam potvrdi transakciju (commit).


def main():
    sedmice = ucitaj_sedmice()
    print("Sedmica po kategoriji:", sedmice.groupby("kategorija").size().iloc[0])
    print()
    print(f"Jednostavna prognoza (ista sedmica prošle godine), zadnjih {TEST_SEDMICA} sedmica:")
    rezultat = jednostavna_prognoza(sedmice)
    print(rezultat.to_string(index=False))
    print()
    print("Ukupni MAE (prosjek svih kategorija):", round(rezultat["mae"].mean(), 1))
    print()

    print("Chronos-2, istih zadnjih 12 sedmica (prvi put traje duže):")
    ai = chronos_prognoza(sedmice)
    poredjenje = rezultat[["kategorija", "prosjek_sedmicno", "mae"]].merge(ai, on="kategorija")
    poredjenje = poredjenje.rename(columns={"mae": "mae_jednostavna"})
    # Pozitivno = Chronos griješi manje od jednostavne prognoze.
    poredjenje["bolje_za"] = poredjenje["mae_jednostavna"] - poredjenje["mae_chronos"]
    print(poredjenje.to_string(index=False))
    print()
    print("Ukupni MAE jednostavna:", round(poredjenje["mae_jednostavna"].mean(), 1))
    print("Ukupni MAE Chronos-2:  ", round(poredjenje["mae_chronos"].mean(), 1))
    print()

    print(f"Prognoza za narednih {BUDUCE_SEDMICA} sedmica:")
    buduca = prognoza_unaprijed(sedmice)
    upisi_prognozu(buduca)
    # Zaokružimo samo brojeve; datum (timestamp) se ne zaokružuje.
    tabela = buduca[["id", "timestamp", "0.1", "predictions", "0.9"]]
    print(tabela.round({"0.1": 1, "predictions": 1, "0.9": 1}).to_string(index=False))
    print(f"Upisano u tabelu prognoze: {len(buduca)} redova.")


if __name__ == "__main__":
    main()
    