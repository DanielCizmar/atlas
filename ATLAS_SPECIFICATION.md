# ATLAS — Project & Feature Specification

> **Explore. Simulate. Discover. Experience.**
>
> Verzia špecifikácie: 1.0 | Stav: plánovaný projekt

## 1. Vízia projektu

ATLAS je responzívna webová aplikácia na interaktívne skúmanie Zeme, leteckej a námornej dopravy, satelitov, astronomických objektov a slnečnej sústavy. Kombinuje realistické 3D vykresľovanie, dostupné živé dáta, astronomické výpočty a časové simulácie.

Cieľom nie je vytvoriť ďalší obyčajný tracker, ale vizuálne prepracované digitálne observatórium, ktoré používateľovi umožní skúmať realitu, objavovať zaujímavé udalosti a plánovať ich pozorovanie v skutočnom svete.

### Základné princípy

- **Explore:** skúmanie Zeme, dopravy, satelitov a vesmíru.
- **Simulate:** ovládanie času a simulácia fyzikálnych a astronomických javov.
- **Discover:** vyhľadávanie výnimočných udalostí a príležitostí na pozorovanie.
- **Experience:** filmové pohyby kamery a automatické vizuálne sekvencie.

### Rozsah

- 29 hlavných funkcionalít (F01–F29).
- 8 samostatných tematických modulov.
- Jedna responzívna webová aplikácia pre PC, mobil a tablet.
- Lokálny vývoj cez Docker Compose; nasadenie až neskôr.
- Cieľová cena hostingu a dátových služieb: 0 € v rámci dostupných bezplatných kvót.
- Bez povinných používateľských účtov, natívnej aplikácie a AI integrácií.

## 2. Hlavné menu a navigácia

Po otvorení aplikácie sa zobrazí samostatné celoobrazovkové hlavné menu. Používateľ si vyberie tematický modul, namiesto toho, aby sa všetky objekty zobrazovali naraz v jednej scéne.

| Modul | Názov v rozhraní | Účel | Navrhovaná URL |
|---|---|---|---|
| 01 | Earth | Živý model Zeme a počasie | `/earth` |
| 02 | Aviation | Letecká doprava | `/aviation` |
| 03 | Maritime | Námorná doprava | `/maritime` |
| 04 | Orbital | Satelity, orbity a vesmírne misie | `/orbital` |
| 05 | Sky | Lokálna obloha, hviezdy a súhvezdia | `/sky` |
| 06 | Solar System | Mesiac, planéty a slnečná sústava | `/solar-system` |
| 07 | Moments | Astronomické udalosti a plánovanie pozorovania | `/moments` |
| 08 | Director | Automatické filmové sekvencie | `/director` |

Hlavné menu (`/`) bude obsahovať vizuálne karty modulov, jemné animácie, jednotný branding a prístup k nastaveniam. Každý modul bude mať vlastnú scénu, relevantné dátové vrstvy, ovládacie prvky a informačné panely. Navigácia umožní návrat do menu aj priame prepínanie modulov. Spoločný čas a stav scény sa pri kompatibilných prechodoch zachovajú.

## 3. Funkčné požiadavky

### MODULE 01 — Earth

| ID | Funkcionalita | Požiadavky |
|---|---|---|
| F01 | Realistic Earth | Realistický 3D glóbus, detailné textúry, oceány, atmosférický rozptyl, odlesky a plynulé otáčanie a približovanie. Bez detailného 3D terénu a budov. |
| F02 | Day & Night | Osvetlenie podľa polohy Slnka a zvoleného času, dynamický terminátor a nočné svetlá miest. |
| F03 | Global Weather | Voliteľné meteorologické vrstvy: animované prúdenie vetra, teplota, zrážky a búrky podľa dostupných dát. |
| F04 | Aurora | Vizualizácia oblastí možného výskytu polárnej žiary a dostupná predpoveď. Jasne odlíšiť predpoveď od potvrdeného pozorovania. |

### MODULE 02 — Aviation

| ID | Funkcionalita | Požiadavky |
|---|---|---|
| F05 | Live Aircraft Tracking | Zobrazenie dostupných polôh lietadiel, výšky, rýchlosti a smeru letu. Plynulá interpolácia medzi aktualizáciami, filtrovanie a sledovanie vybraného lietadla zvonka. |
| F06 | Aircraft Inspector | Detail lietadla: identifikátor, typ, aerolinka, dostupné údaje o odlete a prílete, posledná aktualizácia a zaznamenaná trajektória. |

### MODULE 03 — Maritime

| ID | Funkcionalita | Požiadavky |
|---|---|---|
| F07 | Live Vessel Tracking | Zobrazenie lodí podľa dostupných AIS dát. Detail: názov, typ, rýchlosť, smer plavby, dostupná destinácia a čas poslednej známej polohy. |

### MODULE 04 — Orbital

| ID | Funkcionalita | Požiadavky |
|---|---|---|
| F08 | Satellite Tracking | Sledovanie ISS, Starlink, GPS, Galileo a ďalších katalogizovaných satelitov. Filtrovanie podľa kategórie a orbitálnej triedy. |
| F09 | Orbital Mechanics | Výpočet polôh z orbitálnych parametrov, zobrazenie dráh, predikcia pohybu, výška a rýchlosť, ground tracks na povrchu Zeme. |
| F10 | Space Debris | Samostatná voliteľná vrstva katalogizovaných objektov vesmírneho odpadu. Nejde o kompletný katalóg všetkého odpadu. |
| F11 | Space Missions | Plánované štarty rakiet, informácie o misiách a dostupné údaje o stave a harmonograme štartov. |

### MODULE 05 — Sky

| ID | Funkcionalita | Požiadavky |
|---|---|---|
| F12 | Stars & Constellations | Hviezdna obloha podľa astronomického katalógu, názvy hviezd, jasnosť a línie súhvezdí. |
| F13 | Sky Mode | Interaktívny pohľad na oblohu z ľubovoľnej polohy na Zemi v zvolenom čase. Manuálne ovládanie; voliteľne GPS a orientačné senzory na kompatibilných mobiloch. |
| F14 | Above Me | Prehľad dostupných lietadiel, satelitov, Mesiaca, planét a ďalších objektov nad zvolenou polohou. Odlíšenie objektov nad horizontom od objektov potenciálne viditeľných voľným okom. |

### MODULE 06 — Solar System

| ID | Funkcionalita | Požiadavky |
|---|---|---|
| F15 | Realistic Moon | Realistická textúra Mesiaca, vypočítaná poloha, fáza, osvetlenie a vzdialenosť. |
| F16 | Planetary Positions | Vypočítané pozície planét slnečnej sústavy podľa zvoleného času. |
| F17 | Solar System Explorer | Interaktívne cestovanie medzi planétami, prezeranie povrchov, dráh a fyzikálnych vlastností. Prepínanie skutočnej a vizuálne upravenej mierky s jasným označením. |

### MODULE 07 — Atlas Moments

| ID | Funkcionalita | Požiadavky |
|---|---|---|
| F18 | Eclipse Simulator | Simulácia zatmení Slnka a Mesiaca, priebehu udalosti, tieňa a oblastí viditeľnosti. |
| F19 | Astronomical Calendar | Kalendár splnov, meteorických rojov, konjunkcií, zatmení a predpokladaných preletov ISS. |
| F20 | Atlas Moments | Vyhľadávanie výnimočných budúcich udalostí, napríklad preletu ISS pred mesačným diskom. Zobrazenie predpokladaného času, miesta, smeru pohľadu, trvania a možnosti nasimulovať udalosť. |
| F21 | Reverse Photography | Používateľ určí požadovanú kompozíciu, napríklad zarovnanie Mesiaca s vybraným cieľom. Systém hľadá vhodné miesto a čas pozorovania. Bez fotografického editora a exportu umeleckých renderov. |

Pri predikciách uvádzať neistotu a čas aktualizácie vstupných údajov. Bez detailného terénu sa plánovanie kompozícií s horskými vrcholmi obmedzí na zjednodušenú geometriu alebo používateľom zadané súradnice a výšku. Viditeľnosť ovplyvňuje počasie, horizont a svetelné podmienky.

### MODULE 08 — Atlas Director

| ID | Funkcionalita | Požiadavky |
|---|---|---|
| F22 | Cinematic Director | Automaticky vyberané filmové sekvencie na základe času, objektov a udalostí. Plynulé pohyby kamery, prechody medzi scénami, externé pohľady na objekty a minimalistické informačné titulky. Možnosť zastaviť automatické prehrávanie. |

Príklad sekvencie: východ Slnka nad Zemou → prechod k ISS → sledovanie lietadla zvonka → presun k Mesiacu. Bez ambientnej hudby, virtuálneho kokpitu a samostatného režimu živej tapety.

### Spoločné funkcionality

| ID | Funkcionalita | Požiadavky |
|---|---|---|
| F23 | Time Machine | Spoločný časový engine: reálny čas, pauza, výber dátumu a času, zrýchlenie a návrat na aktuálny čas. |
| F24 | Historical Replay | Prehrávanie dostupnej zaznamenanej histórie polôh objektov a ich trajektórií. Jasne označený dostupný časový rozsah. |
| F25 | Reality Jump | Filmové presuny kamery medzi Zemou, lietadlami, satelitmi a astronomickými telesami. Externý pohľad, nie vstup do kokpitu alebo stanice. |
| F26 | Universal Search | Vyhľadávanie miest, lietadiel, lodí, satelitov a astronomických objektov; prechod do príslušného modulu a na vybraný objekt. |
| F27 | Measurement Tools | Meranie vzdialeností, výšok, rýchlostí a geografických súradníc. Jasne rozlišovať vzdialenosť po povrchu a priamu vzdialenosť v priestore. |
| F28 | Object Comparison | Vizuálne porovnávanie veľkostí, vzdialeností a rýchlostí objektov, s označením mierky a jednotiek. |
| F29 | Scene Sharing | Zdieľateľná URL obsahujúca modul, identifikátor objektu, polohu a orientáciu kamery, čas a relevantné nastavenia scény. Bez potreby účtu. |

## 4. Čas a dôveryhodnosť dát

ATLAS musí rozlišovať tri režimy:

| Režim | Význam |
|---|---|
| LIVE | Najnovšie dostupné pozorované dáta; nemusia byť okamžité ani úplné. |
| REPLAY | Skutočne zaznamenané historické dáta v dostupnom časovom rozsahu. |
| SIMULATION | Vypočítané polohy a predikcie podľa matematického modelu. |

- Astronomické polohy a satelitné dráhy je možné vypočítavať pre zvolený čas v rámci použiteľnosti modelu a vstupných dát.
- Budúce skutočné polohy lietadiel a lodí nie sú známe. Prípadný krátkodobý odhad musí byť označený ako odhad.
- Pri zmene času sa živé vrstvy buď skryjú, alebo nahradia dostupnou historickou či predikovanou vrstvou.
- Dátové vrstvy zobrazia zdroj, čas poslednej aktualizácie, jednotky a prípadnú nedostupnosť alebo neaktuálnosť dát.
- Pri výpadku zdroja sa aplikácia nesmie tváriť, že staré alebo ilustračné dáta sú živé.

## 5. Technologický stack

| Technológia | Účel |
|---|---|
| React + TypeScript | Frontend a aplikačná logika |
| Vite | Vývojový server a build |
| CesiumJS | Primárny 3D engine pre Zem a geografické vizualizácie |
| Three.js | Voliteľný engine samostatných astronomických scén, iba ak je potrebný |
| GLSL | Vlastné grafické efekty a shadery |
| Tailwind CSS | Responzívne používateľské rozhranie |
| Zustand | Spoločný stav aplikácie |
| Hono + Node.js | Backend, adaptér externých API, cache |
| Satellite.js | Orbitálne výpočty (SGP4) |
| Astronomy Engine | Astronomické výpočty |
| SQLite | Lokálna história, až pri implementácii replay |
| Docker Compose | Lokálny vývoj a prevádzka |
| Git + GitHub | Verziovanie a repozitár |
| Cloudflare | Kandidát na neskoršie bezplatné nasadenie |

Technológie sú navrhovaným základom. Konkrétne verzie, dostupnosť dátových zdrojov, licencie a podmienky bezplatného hostingu je potrebné overiť pri implementácii. Backend navrhovať tak, aby bol čo najmenej závislý od Node.js špecifických rozhraní a lokálnej databázy; prípadná cloudová migrácia SQLite a zberu histórie bude samostatná úloha.

## 6. Architektúra

```mermaid
flowchart TD
    A[PC / Mobile Browser] --> B[Main Menu and Navigation]
    B --> C[Eight Feature Modules]
    C --> D[Atlas Core]
    D --> E[Backend API and Cache]
    E --> F[External Data Providers]
    E --> G[(History Storage - later)]
```

### Atlas Core

| Komponent | Zodpovednosť |
|---|---|
| Rendering Engine | Správa 3D scén, objektov, textúr, vrstiev a kvality vykresľovania. |
| Camera Engine | Orbitálne a voľné ovládanie, sledovanie objektu, Reality Jump a Director. |
| Time Engine | Jednotný simulačný čas a režimy LIVE, REPLAY a SIMULATION. |
| Coordinate Engine | Transformácie geografických, orbitálnych a astronomických súradníc. |
| Simulation Engine | Astronomické a orbitálne výpočty a predikcie. |
| Data Manager | Normalizácia dát, načítavanie, cache, aktualizácie a stav zdrojov. |
| Object Manager | Identifikácia, výber, filtrovanie a detail objektov. |
| Scene State | Zdieľanie stavu modulov, kamery a času prostredníctvom URL. |

### Navrhovaná štruktúra repozitára

```text
atlas/
├── ATLAS_SPECIFICATION.md
├── README.md
├── compose.yaml
├── .env.example
├── .gitignore
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   ├── public/
│   │   ├── textures/
│   │   └── models/
│   └── src/
│       ├── app/
│       ├── core/
│       ├── modules/
│       │   ├── earth/
│       │   ├── aviation/
│       │   ├── maritime/
│       │   ├── orbital/
│       │   ├── sky/
│       │   ├── solar-system/
│       │   ├── moments/
│       │   └── director/
│       ├── components/
│       ├── shaders/
│       ├── stores/
│       └── utils/
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── routes/
│       ├── providers/
│       ├── services/
│       ├── cache/
│       └── history/
└── docs/
```

Štruktúra je návrh; nevytvárať prázdne implementácie všetkých modulov vopred. Moduly a závislosti pridávať postupne.

### Lokálny vývoj

Po vytvorení projektu bude cieľovým príkazom:

```bash
docker compose up --build
```

- Frontend: Vite, typicky port `5173`; backend: typicky port `3000`.
- PC: `http://localhost:5173`.
- Mobil v rovnakej sieti: `http://<IP-PC>:5173`, pri správne nastavenom bindovaní portov a firewalle.
- Frontend používa relatívne `/api` cez vývojový proxy, aby mobil nevolal svoj vlastný `localhost`.
- GPS a niektoré orientačné API môžu vyžadovať HTTPS alebo bezpečný kontext; pri mobilnom vývoji počítať s manuálnym zadaním polohy.
- API kľúče ukladať na backend, nie do verejného frontend buildu. `.env` nesmie byť commitnutý.
- História sa neskôr uloží do perzistentného Docker volume; zatiaľ databáza nie je potrebná.

## 7. UI/UX a nefunkčné požiadavky

| Oblasť | Požiadavka |
|---|---|
| Platforma | Moderný webový prehliadač; bez požiadavky na inštaláciu. |
| Rozhranie | Prémiový minimalistický tmavý a filmový dizajn, samostatné hlavné menu. |
| Desktop | Veľká 3D scéna, bočné panely, ovládanie myšou, rozšírená časová os. |
| Mobil | Dotykové gestá, kompaktné ovládanie, vysúvacie spodné panely, adaptívne menu. |
| Grafika | Realistické textúry, osvetlenie a atmosféra, plynulé animácie. |
| Výkon | Cieľ 60 FPS na vhodnom PC a 30–60 FPS na vhodnom mobile; nejde o garanciu. |
| Kvalita | Adaptívne aj manuálne nastavenie rozlíšenia, hustoty objektov a efektov. |
| Prístupnosť | Čitateľné popisy, klávesnicové ovládanie UI, rešpektovanie reduced-motion pre nepovinné animácie. |
| Jazyk | Angličtina ako navrhovaný jazyk UI pre medzinárodné portfólio. |
| Architektúra | Modulárna, testovateľná a dlhodobo rozšíriteľná. |
| Náklady | Bez povinných platených služieb; bezplatný hosting až po lokálnom vývoji. |

Grafiku vykresľuje zariadenie používateľa. Backend primárne poskytuje a spracúva dáta. Neaktívne moduly nemajú zbytočne načítavať veľké textúry, aktualizovať zdroje ani vykresľovať scény.

## 8. Vývojová roadmapa

Fázy sú orientačný plán pre jedného vývojára. Každá fáza má skončiť spustiteľnou, otestovateľnou verziou. Časové odhady nie sú termínmi ani garanciou; celkový rozsah zodpovedá približne 6–12 mesiacom hobby vývoja, prípadne viac.

### v0.1 — Foundation (1 týždeň)

- [ ] Inicializácia repozitára a základnej štruktúry.
- [ ] Docker Compose pre frontend a backend.
- [ ] Hlavné menu s ôsmimi samostatnými modulmi.
- [ ] Responzívny layout pre PC a mobil.
- [ ] Základ navigácie a Atlas Core.

**Výstup:** spustiteľná aplikácia s menu, navigáciou a funkčným základom na PC aj mobile.

### v0.2 — Living Earth (2–3 týždne)

- [ ] Realistický model Zeme (F01).
- [ ] Atmosféra, oceány, textúry a kamera.
- [ ] Dynamický deň a noc (F02).
- [ ] Základný Time Engine (F23).

**Výstup:** kvalitný interaktívny glóbus so synchronizovaným osvetlením a ovládaním času.

### v0.3 — Aviation & Maritime (2–4 týždne)

- [ ] Overenie bezplatných dátových zdrojov a licencií.
- [ ] Živé sledovanie lietadiel (F05).
- [ ] Detail lietadiel (F06).
- [ ] Sledovanie lodí (F07).
- [ ] Interpolácia, filtre, trajektórie a externé sledovanie objektu.

**Výstup:** dva samostatné dopravné moduly s dostupnými živými dátami.

### v0.4 — Orbital Explorer (2–3 týždne)

- [ ] Sledovanie ISS a satelitov (F08).
- [ ] Orbitálne výpočty, dráhy a ground tracks (F09).
- [ ] Vesmírny odpad (F10).
- [ ] Vesmírne misie (F11).

**Výstup:** orbitálny modul s vypočítanými polohami a trajektóriami.

### v0.5 — Sky & Solar System (3–5 týždňov)

- [ ] Hviezdy a súhvezdia (F12).
- [ ] Sky Mode (F13).
- [ ] Above Me (F14).
- [ ] Mesiac a fázy (F15).
- [ ] Pozície planét a prieskum slnečnej sústavy (F16, F17).

**Výstup:** lokálne planetárium a samostatný prieskumník slnečnej sústavy.

### v0.6 — Living Environment (2–3 týždne)

- [ ] Globálne počasie: vietor, teplota, zrážky a búrky (F03).
- [ ] Animované meteorologické vrstvy.
- [ ] Vizualizácia a predpoveď polárnej žiary (F04).

**Výstup:** modul Earth rozšírený o dynamické environmentálne vrstvy.

### v0.7 — Atlas Moments (3–5 týždňov)

- [ ] Simulácia zatmení (F18).
- [ ] Astronomický kalendár (F19).
- [ ] Vyhľadávanie výnimočných udalostí (F20).
- [ ] Reverse Photography (F21).
- [ ] Overenie výpočtov proti referenčným astronomickým údajom.

**Výstup:** plánovač udalostí a pozorovania v skutočnom svete.

### v0.8 — Experience Engine (2–4 týždne)

- [ ] Reality Jump (F25).
- [ ] Filmový kamerový systém.
- [ ] Atlas Director a automatické sekvencie (F22).
- [ ] Plynulé prechody kompatibilných scén.

**Výstup:** ikonický filmový zážitok Atlasu.

### v0.9 — Advanced Tools (2–3 týždne)

- [ ] Historický replay a perzistentné ukladanie (F24).
- [ ] Globálne vyhľadávanie (F26).
- [ ] Meracie nástroje (F27).
- [ ] Porovnávanie objektov (F28).
- [ ] Zdieľanie scén prostredníctvom URL (F29).

**Výstup:** kompletná sada spoločných nástrojov. Podľa dostupnosti a licencie dát možno jednoduchý zber histórie spustiť už pri vývoji dopravných modulov, aby replay mal neskôr reálne dáta.

### v1.0 — Polish & Release (2–4 týždne)

- [ ] Optimalizácia výkonu a adaptívnej grafickej kvality.
- [ ] Testovanie PC, mobilu a dotykového ovládania.
- [ ] Testovanie výpadkov, limitov a neaktuálnych dát.
- [ ] Kontrola licencií a atribúcií textúr, katalógov a dát.
- [ ] Dokumentácia a prezentačné demo.
- [ ] Overenie a konfigurácia bezplatného cloudového nasadenia.

**Výstup:** verejne prezentovateľná aplikácia, pokiaľ je možné zabezpečiť prevádzku v rámci bezplatných limitov.

## 9. Obmedzenia a riziká

| Riziko | Prístup |
|---|---|
| Obmedzené bezplatné ADS-B a AIS dáta | Overiť pokrytie, licencie a kvóty ešte pred integráciou; využiť cache, regionálne filtrovanie alebo nižšiu frekvenciu, transparentne označiť obmedzenia. |
| Historické dáta | Ukladať iba dáta, ktorých licencia to povoľuje; nastaviť retenčnú dobu a limit veľkosti úložiska. Bez bežiaceho zberu nevzniká úplná história. |
| Presnosť orbitálnych predikcií | Používať aktuálne orbitálne parametre, zobrazovať neistotu; obzvlášť pri krátkych tranzitoch ISS. |
| Astronomické udalosti | Validovať voči referenčným dátam; odlíšiť geometrickú viditeľnosť od reálnej pozorovateľnosti. |
| Reverse Photography bez terénu | Začať jednoduchými astronomickými zarovnaniami, nepredstierať presné modelovanie horizontu a prekážok. |
| Mobilný GPU výkon | Lazy loading, obmedzenie hustoty objektov, adaptívne rozlíšenie, optimalizácia animácií. |
| Rozdielne 3D mierky | Označiť vizuálne upravené veľkosti a vzdialenosti; použiť vhodné súradnicové systémy. |
| Bezplatný hosting | Nasadenie riešiť neskôr; prispôsobiť úložisko, výpočty a kvóty platforme. Neobmedzená nepretržitá prevádzka zdarma nie je garantovaná. |
| Rozrastanie rozsahu | Implementovať po fázach a nepridávať nevybrané funkcionality bez zmeny špecifikácie. |

## 10. Mimo rozsahu projektu

Nasledujúce funkcionality používateľ výslovne nevybral:

- Živá oblačnosť podľa meteorologických dát.
- Detailný 3D terén a budovy.
- Geografické vrstvy: hranice štátov, mestá a časové pásma.
- Virtuálny kokpit lietadla.
- Simulovaný pohľad priamo z perspektívy satelitu alebo ISS.
- Vizualizácia pokrytia satelitov.
- What If Mode.
- Invisible Earth.
- Multiverse View.
- Cosmic Photographer a fotografický editor.
- Discovery Passport.
- Ambientný zvuk a soundtrack.
- Ambient Display a živá tapeta.
- Obľúbené objekty.
- Upozornenia na udalosti.

Ďalej nie sú požadované natívne mobilné a desktopové aplikácie, PWA, používateľské účty, AI integrácie, hosting na Raspberry Pi ani platené služby.

## 11. Kritériá kvality a dokončenia

- [ ] Každá z 29 funkcionalít je implementovaná a otestovaná, alebo je jej dátové obmedzenie výslovne zdokumentované a schválené ako zmena rozsahu.
- [ ] Všetkých osem modulov je samostatne dostupných cez hlavné menu.
- [ ] Aplikácia sa dá lokálne spustiť cez Docker Compose.
- [ ] Rozhranie je použiteľné na PC aj mobile bez inštalácie.
- [ ] Výpočty polôh, času a jednotiek sú overené na referenčných prípadoch.
- [ ] Živé, historické a simulované dáta sú jednoznačne rozlíšené.
- [ ] Zlyhanie externého zdroja nespôsobí pád celej aplikácie.
- [ ] Scény a animácie sú optimalizované a otestované na reálnych zariadeniach.
- [ ] README obsahuje postup spustenia, konfiguráciu a atribúcie dátových zdrojov.
- [ ] Neskoršie cloudové nasadenie rešpektuje bezplatné kvóty a licencie.

## 12. Priorita prvého kroku

Začať iba fázou **v0.1 — Foundation**. Následne vytvoriť kvalitný 3D model Zeme vo fáze v0.2. Neimplementovať naraz všetkých 29 funkcionalít.

Najdôležitejšie odlišovacie funkcionality výsledného produktu sú **Atlas Moments (F20), Reverse Photography (F21), Atlas Director (F22) a Reality Jump (F25)**. Ich kvalita je dôležitejšia než pridávanie ďalších nesúvisiacich vrstiev.

---

*ATLAS — Project Specification v1.0*
