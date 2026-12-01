# Analiza prodaje (2024–2025)

Podaci: sve narudžbe od januara 2024. do decembra 2025., bez otkazanih (84 od 2.068).
Iznos stavke je količina × cijena × (1 − rabat / 100).

## 1. Promet je u 2025. porastao za 34 %

U 2024. promet je bio 192.755,41 KM, a u 2025. 258.833,97 KM.
Najslabiji mjesec je januar 2024. (8.505,32 KM), a najjači decembar 2025. (31.806,68 KM).

Izvor: grafik „Promet po mjesecima“, `sql/promet-po-mjesecima.sql`.

## 2. Prodavnice donose više od polovine prometa

Prodavnice čine 54,7 % prometa (247.095,69 KM), kafići 26,3 %, restorani 14,0 %,
a hoteli i kancelarije zajedno samo 5 %.
Najveći kupac je Market Zvijezda iz Sarajeva sa 57.458,85 KM.
Top 10 kupaca (od 60) donosi 57,6 % ukupnog prometa, pa je firma dosta ovisna o malom broju kupaca.

Izvor: grafik „Promet po vrsti kupca“ i tabela „Top 10 kupaca“.

## 3. Voda i sokovi se ljeti prodaju više nego duplo, kafa zimi

U ljetnim mjesecima (jun–avgust) prodano je 2,7 puta više vode nego zimi (decembar–februar):
40.878,49 KM naspram 15.315,12 KM. Sokovi 2,3 puta više.
Kafa i čaj ide obrnuto: zimi 28.981,22 KM, ljeti samo 14.990,67 KM.
Prijedlog: prije ljeta povećati zalihe vode i sokova, a prije zime kafe.

Izvor: grafik „Promet po kategoriji“, `sql/promet-po-kategoriji.sql`.

## 4. Kafa u zrnu je najprodavaniji proizvod

Kafa u zrnu 1 kg donijela je 24.402,17 KM, ispred mineralne vode 0,5 l (21.785,22 KM)
i gazirane vode 1,5 l (20.531,25 KM).

Izvor: tabela „Top 10 proizvoda“, `sql/top-proizvodi.sql`.

## 5. Četiri narudžbe stoje u obradi mjesecima

Na dan 31.12.2025. ima 13 narudžbi koje stoje u obradi ili su poslate više od 7 dana.
Devet ih je iz zadnje sedmice decembra (čekaju 8–9 dana), što je očekivano pred praznike.
Ali četiri su stare: najstarija (N-2024-00417, Kafić Sunce) čeka od 10.7.2024., tj. 539 dana.
Te četiri narudžbe vjerovatno su zaboravljene i treba ih provjeriti s kupcima.

Izvor: tabela „Narudžbe koje stoje duže od 7 dana“, `sql/narudzbe-koje-stoje.sql`.