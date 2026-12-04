# Narudžbe: praksa

Aplikacija za pregled i unos narudžbi kupaca (distribucija pića i grickalica).
Zadatak i uputstvo za postavljanje od nule: [kit/zadatak.md](kit/zadatak.md).

## Pokretanje

```bash
npm install
cp .env.example .env.local
npm run baza
npm run dev
```

U `.env.local` upiši `DATABASE_URL`. `npm run baza` briše sve i učitava tabele, početne podatke i `migracije/`. `npm run dev` pokreće frontend (obično http://localhost:5173) i backend (port 3000).

`npm run dev` radi u jednom terminalu, a ostale komande (`npm run baza`, `git`) idu u drugi.

## Šta radi (Faza 1)

- Lista narudžbi u Data Gridu: sortiranje, filter, pretraga (i bez kvačica), brzi filter po statusu, prikaz za mobitel.
- Detalji narudžbe: stavke, ukupan iznos, način plaćanja.
- Nova narudžba i izmjena narudžbe u statusu `KREIRANA` (ista forma). Broj narudžbe dodjeljuje server.
- Provjere na serveru i u formi (ista Zod šema u `shared/narudzba.ts`), uključujući neaktivan i nepostojeći proizvod.
- Brisanje narudžbe u statusu `KREIRANA`.
- Promjena statusa samo po tabeli dozvoljenih prelaza.
- Način plaćanja (`GOTOVINA`, `KARTICA`, `VIRMAN`), migracija `migracije/001-nacin-placanja.sql`.

Sve stavke Faze 1 iz kontrolne liste su testirane i označene u `kit/zadatak.md`.

## Šta radi (Faza 2: analitika)

Stranica **Analitika** (tab u traci gore). Svaki upit je u folderu `sql/`, a server ga čita na ruti `/api/analitika/...`.

- Grafik prometa po mjesecima (`sql/promet-po-mjesecima.sql`).
- Top 10 kupaca i top 10 proizvoda po prometu (`sql/top-kupci.sql`, `sql/top-proizvodi.sql`).
- Grafik prometa po vrsti kupca i po kategoriji, po mjesecima (`sql/promet-po-vrsti-kupca.sql`, `sql/promet-po-kategoriji.sql`).
- Narudžbe koje stoje u `U_OBRADI` ili `POSLATA` više od 7 dana (`sql/narudzbe-koje-stoje.sql`). „Danas“ je zadnji datum u podacima.
- Nalazi iz podataka su u `ANALIZA.md`.

## Dorade po komentarima nakon pregleda

- Navigaciona traka gore: Narudžbe, Kupci, Proizvodi, Analitika.
- Brisanje narudžbe direktno iz tabele (kanta), samo za status `KREIRANA`.
- Promjena statusa dvoklikom u tabeli: nude se samo dozvoljeni sljedeći statusi i izmjena se odmah sačuva.
- U formi se sam otvori novi red stavke kad se izabere proizvod u zadnjem redu, a prazan red se ne sprema.

## Šifarnici

Stranice **Kupci** i **Proizvodi** (tabovi u traci gore).

- Lista svih kupaca i proizvoda u Data Gridu, sa sortiranjem, filterom i pretragom. Uz svakog kupca piše broj njegovih narudžbi, a uz proizvod u koliko se stavki pojavljuje.
- Dodavanje i izmjena u formi u dijalogu. Pravila su zajednička za formu i server (`shared/kupac.ts`, `shared/proizvod.ts`).
- Šifru kupca daje server (`K0061`, `K0062`...), a šifru proizvoda upisuje korisnik (npr. `VOD-007`).
- Kupci i proizvodi se ne brišu nego **deaktiviraju** (i mogu se ponovo aktivirati). Neaktivni se ne nude u formi za narudžbu, a server odbija narudžbu za neaktivnog kupca ili proizvod.
- Nova cijena proizvoda važi samo za nove narudžbe: svaka stavka čuva cijenu iz trenutka narudžbe.
- Migracija `migracije/002-kupac-aktivan.sql` dodaje kupcima kolonu `aktivan` (proizvodi je imaju od početka).

## Audit trail

- Kad se narudžba izmijeni kroz formu, server upiše vrijeme izmjene (kolona `izmijenjena`, migracija `migracije/003-narudzba-izmijenjena.sql`).
- U detaljima narudžbe tada piše „Naknadno izmijenjena: datum u vrijeme“.
- Za sada se bilježi samo **kad**; **ko** je mijenjao može se dodati kad aplikacija bude imala prijavu korisnika.

## Bonus (dodatno, nije bilo u zadatku)

- Greške se prikazuju crvenom porukom, a uspjeh zelenom (prije su sve poruke bile zelene).
- Prije otkazivanja narudžbe aplikacija pita „Otkazati narudžbu?“, jer se otkazivanje ne može poništiti.
- Olovka pored kante u listi narudžbi, za brzu izmjenu.
- Oblačići (tooltip) na sivim dugmadima objašnjavaju zašto akcija nije dostupna.
- Kratko uputstvo ispod tabele narudžbi (klik otvara detalje, dvoklik mijenja status).
- U formi proizvoda šifra se sama piše velikim slovima, a ako šifra već postoji, poruka se prikaže ispod polja.
- Cijena proizvoda može imati najviše dvije decimale, kao i u bazi.

Poboljšanja predložena nakon pregleda Faze 1 (odobrena):

- **Napomena u formi za narudžbu**: polje za uputu dostavljaču ili knjigovodstvu (npr. „Ulaz iz dvorišta.“, „Dostava prije 9h.“). Kolona je postojala u bazi i vidjela se u detaljima, ali je nove narudžbe nisu mogle dobiti. Upisuje se i kod izmjene narudžbe.
- **Upozorenje za cijenu**: kad se cijena u stavci razlikuje od cjenovnika, ispod polja narandžasto piše cijena iz cjenovnika (npr. „Cjenovnik: 0,85 KM“). Nije greška, jer posebna cijena je dozvoljena, ali pomaže uhvatiti grešku u kucanju (8,5 umjesto 0,85).

## Odluke (potvrdila mentorica)

- Forma za novu narudžbu kao početni datum stavlja pravi današnji datum, a ne zadnji datum u podacima (31.12.2025.).
- Kad status postane `ISPORUCENA`, server sam upiše datum isporuke (današnji, ali ne raniji od datuma narudžbe).
- Nova narudžba nema unaprijed izabran način plaćanja: korisnik ga mora izabrati.
- Kupci i proizvodi se deaktiviraju umjesto brisanja, da podaci ostanu za historiju i analize.
- Audit trail za sada bilježi samo kad je narudžba izmijenjena. Računa se izmjena kroz formu (kupac, datum, stavke); promjena statusa ima svoj tok i ne upisuje se kao izmjena.

## Šta još ne radi / nije urađeno

- Faza 3 (pametni algoritmi) nije urađena.
- Kopiranje narudžbe (dugme u detaljima koje otvori formu s istim kupcem i stavkama) je predloženo i odobreno, ali još nije urađeno.
- Nema automatskih testova; testirano je ručno, po kontrolnoj listi.
- `npm run baza` briše i sve narudžbe unesene kroz aplikaciju (tako je zamišljeno).
- Test narudžbe unesene kroz aplikaciju imaju današnji datum, pa ulaze u analitiku. Za tačne brojeve iz `ANALIZA.md` prvo pokreni `npm run baza`.

## Struktura

- `server/index.ts`: sve API rute (Hono), `server/db.ts`: veza s bazom i transakcije
- `shared/narudzba.ts`: pravila za narudžbu (Zod), statusi i načini plaćanja; koriste ih i forma i server
- `src/narudzbe/`: lista, detalji i forma
- `src/analitika/`: stranica Analitika, grafikoni i tabele
- `shared/kupac.ts`, `shared/proizvod.ts`: pravila za kupca i proizvod (Zod)
- `src/sifarnici/`: stranice i forme za kupce i proizvode
- `migracije/`: promjene šeme baze
- `sql/`: SQL upiti (`prvi-upit.sql` i upiti za analitiku)
