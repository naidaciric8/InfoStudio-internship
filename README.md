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

Za asistenta (Faza 3) u `.env.local` upiši i `GOOGLE_GENERATIVE_AI_API_KEY` (besplatan ključ s https://aistudio.google.com/apikey).

`npm run dev` radi u jednom terminalu, a ostale komande (`npm run baza`, `git`) idu u drugi.

Prvi korisnik se dodaje iz terminala: `node --env-file=.env.local --import tsx scripts/korisnik.ts`. Skripta pita za ime, email i lozinku. Ako email već postoji, mijenja mu lozinku.

Testovi za pravila narudžbe: `npm test` (Vitest).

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
- Narudžbe koje stoje u `U_OBRADI` ili `POSLATA` više od 7 dana (`sql/narudzbe-koje-stoje.sql`). „Danas“ je 31.12.2025 (view `danas_analitike`, migracija `migracije/005-danas-analitike.sql`).
- Nalazi iz podataka su u `ANALIZA.md`.

## Šta radi (Faza 3: prognoza i asistent)

Python skripta u folderu `prognoza/` (paketi preko `uv`). Pokreće se iz tog foldera: `cd prognoza`, pa `uv run main.py`. Connection string čita iz `../.env.local`. Prvo pokretanje preuzme model Chronos-2 (oko pola GB). Poslije `npm run baza` skriptu treba pokrenuti ponovo, jer `npm run baza` briše i prognozu.

- Iz baze pročita prodane količine po sedmici i kategoriji (`sql/sedmicne-kolicine.sql`). Svaka kategorija ima svaku sedmicu, a sedmica bez prodaje ima 0. Uzimaju se samo cijele sedmice (zadnji datum u podacima je srijeda, pa se ta sedmica izostavlja).
- Jednostavna prognoza: zadnjih 12 sedmica pogađa kao istu sedmicu prošle godine i izmjeri grešku (MAE) po kategoriji. Ukupni MAE je 197,7 komada sedmično, a greška je od 28 % (voda) do 82 % (ugostiteljski potrošni). To je mjerilo koje Chronos-2 treba pobijediti.
- Chronos-2 pogađa istih 12 sedmica. Ukupni MAE je 159,8, dakle oko 19 % manji nego kod jednostavne prognoze. Bolji je u 5 od 6 kategorija (najviše kod slatkiša i grickalica), a lošiji samo kod kafe i čaja, koja ima stabilnu zimsku sezonu, pa je tu „ista sedmica prošle godine“ dobra metoda. Raspon p10–p90 obuhvati oko 70 % stvarnih sedmica (očekivano 80 %).
- Prognoza za narednih 8 sedmica (Chronos-2 iz svih sedmica): srednja vrijednost, p10 i p90 po kategoriji i sedmici upisuju se u tabelu `prognoze` (migracija `migracije/004-prognoze.sql`). Skripta prvo obriše staru prognozu, pa upiše novu, sve u jednoj transakciji. Negativna prognoza se stavlja na 0.
- Grafik prognoze na Analitici (`src/analitika/PrognozaProdaje.tsx`, ruta `/api/analitika/prognoza`, upit `sql/prognoza.sql`): puna linija je stvarna prodaja zadnjih 26 sedmica, isprekidana je prognoza za 8 sedmica, a blijedi pojas je raspon p10–p90. Kategorija se bira desno gore. Grafik ne zavisi od izabranog perioda.
- Asistent (`server/asistent.ts`, ruta `POST /api/asistent`, tab **Asistent**): odgovara na pitanja iz podataka preko Vercel AI SDK i modela Gemini (`gemini-3.5-flash-lite`). Ne piše SQL sam, nego koristi pet alata koji samo čitaju podatke: `najboljiKupci` (promet po kupcu), `najboljiProizvodi` (promet i količina po proizvodu), `narudzbeKojeStoje` (narudžbe u obradi ili poslate duže od 7 dana), `prognozaProdaje` (prognoza iz tabele `prognoze`) i `prometPoKategoriji` (promet i količina po kategoriji i mjesecu). Kupci, proizvodi i kategorije se mogu filtrirati po gradu, vrsti kupca, periodu i mjesecima (npr. „ljeti“ = jun, jul i avgust u obje godine). Na ekranu se ispod odgovora vidi koje je alate pozvao i s kojim filterima. 
Ekran izgleda kao chat: pitanja su desno, odgovori lijevo, i svi ostaju na ekranu jedan ispod drugog. Asistent pamti razgovor: uz novo pitanje ekran šalje i zadnjih 10 poruka, pa razumije i pitanja kao „A u Sarajevu?“ poslije pitanja o Mostaru. Dugme „Novi razgovor“ počinje ispočetka. Ispod polja piše na šta asistent može odgovoriti, a na pitanje van podataka (npr. „Kako se zovem?“) ljubazno kaže da odgovara samo o podacima iz aplikacije.


## Prijava korisnika (dodatno, nije bilo u zadatku)

- Bez prijave server ne daje podatke: `server/zastita.ts` provjerava zahtjeve i vraća 401.
- U bazi je samo hash lozinke (scrypt sa solju). Sesija vrijedi 12 sati, a token je u `httpOnly` kolačiću.
- Odjava briše sesiju. Kad sesija istekne usred rada, aplikacija se vrati na prijavu.
- Nema registracije: aplikacija je interna, pa se korisnici dodaju skriptom.
- Migracije: `006-korisnici.sql` i `007-narudzba-izmijenio.sql`.


## Dorade po komentarima nakon pregleda

- Navigaciona traka gore: Narudžbe, Kupci, Proizvodi, Analitika.
- Brisanje narudžbe direktno iz tabele (kanta), samo za status `KREIRANA`.
- Promjena statusa dvoklikom u tabeli: nude se samo dozvoljeni sljedeći statusi i izmjena se odmah sačuva.
- U formi se sam otvori novi red stavke kad se izabere proizvod u zadnjem redu, a prazan red se ne sprema.

## Dorade po drugom pregledu (ujednačeni ekrani i analitika)

Isto ponašanje na svim ekranima s tabelom (Narudžbe, Kupci, Proizvodi):

- Pretraga je uvijek vidljiva iznad tabele, na mjestu gdje je bila lupa (zajednička traka `src/zajednicko/TrakaTabele.tsx`).
- Klik na red otvara detalje. Novi su detalji kupca (podaci, promet i njegove narudžbe) i detalji proizvoda (prodana količina, promet i narudžbe u kojima se pojavljuje).
- Dvoklik na status ga mijenja: status narudžbe, a kod kupaca i proizvoda aktivan / neaktivan.
- Olovka otvara formu za izmjenu, a isto dugme „Izmijeni“ postoji i u detaljima.
- Ispod svake tabele je kratko uputstvo, a proizvodi su na početku sortirani po nazivu, kao kupci.

Analitika, po uzoru na MUI Dashboard template:

- Na vrhu KPI kartice: promet, broj narudžbi i prosječna narudžba za zadnji mjesec u podacima, s promjenom u odnosu na prethodni mjesec i malim grafom trenda za 12 mjeseci (`sql/kpi.sql`), i broj narudžbi koje stoje duže od 7 dana.
- Grafovi i tabele su u Grid rasporedu, jedno pored drugog, kompaktnije. Novi je donut chart s udjelom vrsta kupaca u prometu.
- Dok se podaci učitavaju, grafovi pokazuju „Učitavanje…“, a tabele sive redove. Kod greške se prikazuje poruka (zajednički hook `src/analitika/useAnalitika.ts`).
- Klik na kupca u top 10 otvara iste detalje kupca kao na ekranu Kupci.
- Filter perioda gore desno (30 dana, 3 mjeseca, 12 mjeseci, sve): mijenja cijelu stranicu, a KPI kartice porede izabrani period s prethodnim periodom iste dužine (`sql/kpi-ukupno.sql`). Period se računa od zadnjeg datuma u podacima, a server prihvata samo ta četiri perioda (`shared/analitika.ts`).

## Sitne dorade u izgledu

- Mjeseci na grafikonima pišu kao „jan 2025“ umjesto „2025-01“ (`formatMjesec` u `src/format.ts`).
- Kraći tekst na KPI karticama, da stane u jedan red.
- Dok se podaci učitavaju, ne prikazuje se broj 0 (Narudžbe, Kupci, Proizvodi).
- Na grafiku prometa po mjesecima nema suvišne legende.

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
- Bilježi se i **ko** je zadnji izmijenio narudžbu (kolona `izmijenio_id`). Server to zna iz sesije, a ne iz forme.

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
- **Kopiranje narudžbe**: dugme „Kopiraj“ u detaljima otvori formu za novu narudžbu s istim kupcem, napomenom i stavkama. Datum je današnji, cijene su iz današnjeg cjenovnika, način plaćanja se bira ponovo, a proizvodi koji više nisu aktivni se ne kopiraju.


## Odluke (potvrdila mentorica)

- Forma za novu narudžbu kao početni datum stavlja pravi današnji datum, a ne zadnji datum u podacima (31.12.2025.).
- Kad status postane `ISPORUCENA`, server sam upiše datum isporuke (današnji, ali ne raniji od datuma narudžbe).
- Nova narudžba nema unaprijed izabran način plaćanja: korisnik ga mora izabrati.
- Kupci i proizvodi se deaktiviraju umjesto brisanja, da podaci ostanu za historiju i analize.
- Audit trail bilježi kad je narudžba izmijenjena, a naknadno je dodano i ko ju je izmijenio. Računa se izmjena kroz formu (kupac, datum, stavke); promjena statusa ima svoj tok i ne upisuje se kao izmjena.
- Jedan klik na status u tabeli ne otvara detalje, jer se status mijenja dvoklikom (isto pravilo na svim ekranima).
- Analitika računa od fiksnog „danas“ = 31.12.2025 (view `danas_analitike`, migracija `migracije/005-danas-analitike.sql`). Narudžbe poslije tog datuma (test narudžbe unesene kroz aplikaciju) ne ulaze u analitiku. Filter perioda računa unazad od tog datuma, a na početku je izabrano 12 mjeseci.
- Kopija narudžbe uzima današnje cijene iz cjenovnika i kopira i napomenu.
- Oblačić na statusu u listi narudžbi: „Dvoklik mijenja status“, a kod isporučene i otkazane da se status više ne može mijenjati.

Moja odluka:

- KPI kartice prate izabrani period i porede ga s prethodnim periodom iste dužine (npr. zadnja 3 mjeseca naspram 3 mjeseca prije toga). Tako promjena u procentima uvijek poredi jednako duge periode, pa je poređenje fer.

## Šta još ne radi / nije urađeno

- Gemini besplatni ključ ima dnevno ograničenje, pa kad se pređe, asistent javi grešku. Razgovor se ne čuva: nestane kad se osvježi stranica.
- Automatski testovi postoje za pravila narudžbe, prelaze statusa, kupca i proizvoda (`shared/*.test.ts`); ostalo je testirano ručno, po kontrolnoj listi.
- `npm run baza` briše i sve narudžbe unesene kroz aplikaciju (tako je zamišljeno).


## Struktura

- `server/index.ts`: pokreće server, spaja rute i hvata greške; `server/db.ts`: veza s bazom i transakcije
- `server/rute/`: API rute (Hono) po temama: `narudzbe.ts`, `kupci.ts`, `proizvodi.ts`, `analitika.ts`, `asistent.ts`, `prijava.ts`
- `server/pomocno.ts`: zajedničko za rute (poruke o greškama, provjera id-a, iznos stavke)
- `shared/narudzbe.test.ts`, `shared/sifarnici.test.ts`: testovi za pravila narudžbe, kupca i proizvoda (Vitest)
- `shared/narudzba.ts`: pravila za narudžbu (Zod), statusi i načini plaćanja; koriste ih i forma i server
- `shared/analitika.ts`: periodi za filter na analitici; koriste ih i stranica i server
- `src/narudzbe/`: lista, detalji i forma
- `src/analitika/`: stranica Analitika, KPI kartice, grafikoni i tabele
- `shared/kupac.ts`, `shared/proizvod.ts`: pravila za kupca i proizvod (Zod)
- `src/sifarnici/`: stranice, forme i detalji za kupce i proizvode
- `src/zajednicko/`: dijelovi koje koristi više ekrana (traka s pretragom, izbor aktivan / neaktivan, prikaz podatka u detaljima)
- `migracije/`: promjene šeme baze
- `sql/`: SQL upiti (`prvi-upit.sql` i upiti za analitiku)
- `prognoza/`: Python skripta za prognozu (Faza 3), upit u `sql/sedmicne-kolicine.sql`, rezultat u tabeli `prognoze`
- `server/asistent.ts`: asistent (Gemini) i njegovi alati
- `src/analitika/PrognozaProdaje.tsx`: grafik prognoze
