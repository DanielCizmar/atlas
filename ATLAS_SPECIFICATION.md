# ATLAS — Project & Feature Specification

> **Explore. Simulate. Discover. Experience.**
>
> Špecifikácia v1.1 · 16. 12. 2026 · Schválený plán vývoja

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

Hlavné menu (`/`) bude obsahovať vizuálne karty modulov, jemné animácie, jednotný branding a prístup k nastaveniam. Modul určuje ovládanie, aktívne vrstvy a panely. Earth, Aviation, Maritime a Orbital zdieľajú jednu scénu Zeme. Moments a Director môžu otvárať existujúce scény. Sky a Solar System dostanú vlastný pohľad podľa potreby. Navigácia umožní návrat do menu aj priame prepínanie modulov. Spoločný čas a stav scény sa pri kompatibilných prechodoch zachovajú.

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

Časová os určuje, **kedy** sa pozeráme. Používateľ môže sledovať aktuálny čas alebo nastaviť konkrétny okamih, pauzu a rýchlosť. Čas sa uchováva v UTC, rozhranie zobrazuje aj časové pásmo.

Každá vrstva zvlášť uvádza, **odkiaľ pochádza poloha alebo hodnota**. V tej istej scéne môže mať lietadlo poslednú nameranú polohu LIVE a ISS polohu vypočítanú pre rovnaký okamih s označením SIMULATION. Ak používateľ zastaví čas, nové merania nesmú posúvať objekty v zastavenej scéne.

| Označenie vrstvy | Význam |
|---|---|
| LIVE | Najnovšie dostupné pozorované dáta; nemusia byť okamžité ani úplné. |
| REPLAY | Skutočne zaznamenané historické dáta v dostupnom časovom rozsahu. |
| SIMULATION | Vypočítané polohy a predikcie podľa matematického modelu. |

- Astronomické polohy a satelitné dráhy je možné vypočítavať pre zvolený čas v rámci použiteľnosti modelu a vstupných dát.
- Budúce skutočné polohy lietadiel a lodí nie sú známe. Prípadný krátkodobý odhad musí byť označený ako odhad.
- Pri zmene času sa živé vrstvy buď skryjú, alebo nahradia dostupnou historickou či predikovanou vrstvou.
- Dátové vrstvy zobrazia zdroj, čas poslednej aktualizácie, jednotky a prípadnú nedostupnosť alebo neaktuálnosť dát.
- Pri výpadku zdroja sa aplikácia nesmie tváriť, že staré alebo ilustračné dáta sú živé.

### Prvé použiteľné verzie a hranice presnosti

Všetkých 29 bodov v § 3 zostáva cieľom. Nasledujúce kroky určujú poradie a overiteľný výsledok prvej implementácie.

| Oblasť | Prvý výsledok | Ďalšie rozšírenie alebo podmienka |
|---|---|---|
| F01–F02, F23 | Vlastná denná a nočná vrstva, atmosféra, kamera a ovládanie času. | Odlesky oceánov posúdiť na mobile. Otestovať rovnodennosť a slnovrat. |
| F03–F04 | Predpoveď polárnej žiary, potom jedna vrstva teploty z globálnej mriežky. | Vietor potrebuje obe zložky rýchlosti. Zrážky a búrky uviesť podľa typu zdroja a času platnosti. |
| F05–F07 | Jedna oblasť, identifikátor objektu, čas merania, poloha a dostupné údaje. | Trasu letu ani destináciu neodvodzovať zo smeru pohybu. Po výpadku ukončiť odhad a označiť poslednú polohu. |
| F08–F11 | ISS a jej stopa na Zemi, potom skupiny družíc a odpad. | Prioritne GP vo formáte OMM JSON, TLE len pre kompatibilitu. Uchovať epochu dráhy aj čas načítania. Štarty majú samostatný zdroj. |
| F12–F17 | Ručná poloha pozorovateľa, obloha, Mesiac a planéty. | Dopravné objekty v Above Me iba pri dostupných dátach. Senzory sú voliteľné. Mierka zobrazenia nemení výpočty. |
| F18–F19 | Lokálne časy zatmenia a kalendár mesačných fáz. | Mapa tieňa vyžaduje samostatný výpočet a kontrolu. Meteorické roje potrebujú katalóg. |
| F20 | Pre zvolené miesto vyhľadať prelety ISS a zoradiť ich podľa najmenšej uhlovej vzdialenosti od stredu Mesiaca. | Pri možnom tranzite spresniť čas minima, porovnať s uhlovým polomerom disku a pred pozorovaním prepočítať z nových údajov. Blízky prelet nie je potvrdený tranzit. |
| F21 | Používateľ určí polohu a výšku pozorovateľa aj cieľa, interval a uhlovú toleranciu. Nájsť časy zarovnania s Mesiacom a zobraziť odchýlku. | Neskôr pridať hľadanie v obmedzenom okruhu. Bez terénu nevieme overiť voľný výhľad ani dostupnosť miesta. |
| F22, F25 | Jedna prerušiteľná sekvencia Zem → ISS. Ručný vstup okamžite vráti ovládanie kamery. | Medzi rôznymi scénami použiť riadený prechod. Nedostupný cieľ preskočiť. |
| F24 | Prehrať záznam jednej oblasti s povoleným ukladaním. | Zobraziť medzery, rozsah a pôvod záznamu. Zvoliť retenciu podľa objemu a licencie. |
| F26–F28 | Vyhľadanie načítaného objektu, meranie vzdialenosti a porovnanie v rovnakých jednotkách. | Neskôr rozšíriť vyhľadávanie o externé katalógy a miesta. |
| F29 | Verziovaná URL pre modul, kameru, čas a voliteľný identifikátor. | Rozlíšiť „teraz“ a pevný čas. Presnú polohu pozorovateľa pridať iba na požiadanie. Pri chýbajúcej histórii obnoviť kameru s vysvetlením. |

### Kandidáti na dáta

Stav overený 16. 12. 2026. Pred integráciou každého zdroja zaznamenať pokrytie, kvóty, povolenia na zobrazenie, archiváciu a ďalšie šírenie, povinnú atribúciu a správanie pri výpadku.

- **Orbity.** [CelesTrak GP](https://celestrak.org/NORAD/documentation/gp-data-formats.php) s explicitným `FORMAT=JSON`. Nové katalógové čísla už môžu presiahnuť kapacitu klasického TLE. [satellite.js](https://github.com/shashwatak/satellite-js/blob/develop/docs/docs/intro.md) podporuje OMM.
- **Astronómia.** [Astronomy Engine](https://github.com/cosinekitty/astronomy/blob/master/source/js/README.md) pre výpočty v prehliadači vrátane miestnych zatmení. Výsledky porovnať s nezávislými referenciami.
- **Lietadlá.** [adsb.lol](https://www.adsb.lol/docs/open-data/api) uvádza ODbL 1.0 a bez kľúča 500 požiadaviek denne na IP. Pri jednom dopyte každých 10 sekúnd ide približne o 83 minút za deň. Obnovovať len aktívnu oblasť a zdieľať odpovede cez backend. [OpenSky](https://opensky-network.org/about/terms-of-use) vyžaduje na prevádzkové používanie REST API písomnú licenciu.
- **Lode.** Pre regionálny prototyp preveriť [Digitraffic vo Fínsku](https://www.digitraffic.fi/en/marine-traffic/). [AISStream](https://aisstream.io/account) aktuálne pozastavil nové registrácie a vydávanie kľúčov.
- **Prostredie.** [NOAA OVATION](https://services.swpc.noaa.gov/json/ovation_aurora_latest.json) pre polárnu žiaru. Pre globálne polia preveriť [NOAA NOMADS](https://nomads.ncep.noaa.gov/) a prípravu malej mriežky mimo prehliadača.

## 5. Technologický stack

| Technológia | Účel |
|---|---|
| React + TypeScript + React Router | Rozhranie, trasy a načítavanie modulov na požiadanie |
| Vite + pnpm workspaces | Vývojový server, build a jeden spoločný lockfile |
| CesiumJS | Zdieľaný glóbus s vlastnými podkladmi bez povinnej služby Cesium ion |
| Three.js | Voliteľný engine samostatných astronomických scén, iba ak je potrebný |
| GLSL | Vlastné grafické efekty a shadery |
| Tailwind CSS | Responzívne používateľské rozhranie |
| Zustand | Výber objektu, nastavenia a ovládanie času. Bez prepisovania všetkých polôh pri každom snímku |
| Hono + Node.js | Backend, adaptér externých API, cache |
| Satellite.js | Orbitálne výpočty (SGP4) |
| Astronomy Engine | Astronomické výpočty |
| SQLite | Lokálna história, až pri implementácii replay |
| Docker Compose | Lokálny vývoj a prevádzka |
| Zod | Overenie odpovedí externých zdrojov a parametrov zdieľanej scény |
| Web Workers | Náročné výpočty dráh a hľadanie udalostí mimo hlavného vlákna, keď to vyžaduje meranie výkonu |
| Vitest + Playwright | Referenčné výpočty, testy prevodov, navigácie a ovládania scény |
| ESLint + Prettier | Statická kontrola a jednotné formátovanie kódu v celom repozitári |
| Git + GitHub | Verziovanie a repozitár |
| Cloudflare | Kandidát pre statický frontend a ľahké API. Zber histórie posúdiť osobitne podľa [limitov Workers](https://developers.cloudflare.com/workers/platform/limits/) |

Závislosti pridávať postupne podľa potrieb jednotlivých fáz. Pri implementácii overiť konkrétne verzie, dostupnosť zdrojov, licencie a podmienky bezplatného hostingu. Oddeliť aplikačnú logiku backendu od rozhraní špecifických pre Node.js a lokálnu databázu. Prípadnú migráciu SQLite a zberu histórie do cloudu riešiť samostatne.

## 6. Architektúra

```mermaid
flowchart TD
    A[React a navigácia] --> B[Aktívny modul]
    B --> C[Ovládanie scény a kamery]
    C --> I[Spoločný glóbus pre Earth, Aviation, Maritime a Orbital]
    C --> J[Sky]
    C --> K[Solar System]
    L[Moments a Director] --> C
    B --> D[Čas a výpočty]
    D --> C
    B --> E[Klient API]
    E --> F[Hono a zdieľaná cache]
    F --> G[Externé zdroje]
    F --> H[(Voliteľná história)]
```

### Atlas Core

Nasledujúce zodpovednosti sa implementujú postupne ako funkcie alebo malé moduly. Samostatnú abstrakciu vytvoriť až pri konkrétnej potrebe.

| Komponent | Zodpovednosť |
|---|---|
| Rendering Engine | Správa 3D scén, objektov, textúr, vrstiev a kvality vykresľovania. |
| Camera Engine | Orbitálne a voľné ovládanie, sledovanie objektu, Reality Jump a Director. |
| Time Engine | Spoločný čas a ovládanie prehrávania. Pôvod údajov patrí jednotlivým vrstvám. |
| Coordinate Engine | Transformácie geografických, orbitálnych a astronomických súradníc. |
| Simulation Engine | Astronomické a orbitálne výpočty a predikcie. |
| Data Manager | Normalizácia dát, načítavanie, cache, aktualizácie a stav zdrojov. |
| Object Manager | Identifikácia, výber, filtrovanie a detail objektov. |
| Scene State | Zdieľanie stavu modulov, kamery a času prostredníctvom URL. |

### Hranice aplikácie

- **React** vlastní rozhranie a životný cyklus scény. Pri prepnutí medzi štyrmi modulmi nad Zemou sa vymenia vrstvy a panely, kamera a glóbus zostávajú. Po odchode zo scény uvoľniť zdroje a zastaviť odbery dát.
- **CesiumJS** vlastní vykresľovanie a ovládanie kamery. Overiť [osvetlenie glóbusu](https://cesium.com/learn/cesiumjs/ref-doc/Globe.html) a [denné a nočné vrstvy](https://cesium.com/learn/cesiumjs/ref-doc/ImageryLayer.html) na vlastných podkladoch. Three.js pridať až po zistení konkrétneho obmedzenia v Sky alebo Solar System.
- **Výpočty** musia fungovať aj bez WebGL. Na hraniciach funkcií uvádzať súradnicovú sústavu, jednotky a referenciu výšky. Napríklad polohu družice v TEME pri danom čase previesť do sústavy rotujúcej so Zemou pred vložením do glóbusu. Testovať aj prechod cez 180. poludník.
- **Hono** spravuje tajné kľúče, kontrolu vstupov, normalizáciu, čas platnosti cache a spoločný limit požiadaviek na zdroj. Odlišovať okamih pozorovania, načítania a čas platnosti modelu. Pri chybe jednej služby majú ostatné vrstvy fungovať ďalej.

### Štruktúra repozitára

ATLAS používa jedno monorepo s pnpm workspaces. Strom ukazuje cieľové usporiadanie počas vývoja vrátane neskorších modulov.

```text
atlas/
├── ATLAS_SPECIFICATION.md
├── README.md
├── .gitattributes
├── .gitignore
├── docs/
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── compose.yaml
├── .env.example
├── apps/
│   ├── web/
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   ├── vite.config.ts
│   │   ├── public/
│   │   │   ├── textures/
│   │   │   ├── models/
│   │   │   └── icons/
│   │   └── src/
│   │       ├── app/             # navigácia, menu, rozloženie
│   │       ├── features/        # obrazovky a ovládanie modulov
│   │       │   ├── earth/
│   │       │   ├── aviation/
│   │       │   ├── maritime/
│   │       │   ├── orbital/
│   │       │   ├── sky/
│   │       │   ├── solar-system/
│   │       │   ├── moments/
│   │       │   └── director/
│   │       ├── scenes/          # zdieľaná 3D scéna, kamera, vrstvy
│   │       │   ├── globe/
│   │       │   ├── sky/
│   │       │   └── solar-system/
│   │       ├── domain/          # čas, súradnice, astronómia, orbity
│   │       │   ├── time/
│   │       │   ├── coordinates/
│   │       │   ├── astronomy/
│   │       │   └── orbits/
│   │       ├── api/             # klient vlastného API
│   │       └── ui/              # opakovane použité prvky rozhrania
│   └── api/
│       ├── Dockerfile
│       ├── package.json
│       └── src/
│           ├── routes/
│           ├── providers/
│           ├── cache/
│           └── history/         # až pri povolenom zbere histórie
└── packages/
    └── contracts/               # spoločné schémy požiadaviek a odpovedí
```

Začať s `apps/web`. Pri prvom externom zdroji pridať `apps/api` a pri zdieľaní schém aj `packages/contracts`. Žiadne prázdne moduly. Testy, shadery a lokálny stav ukladať vedľa kódu, ktorý ich používa. Spoločné výpočty presunúť do samostatného balíka až vtedy, keď ich bude používať aj server. Veľké odvodené dátové súbory držať mimo Gitu, zaznamenať ich pôvod, licenciu a postup prípravy.

### Lokálny vývoj

Po vytvorení projektu bude cieľovým príkazom:

```bash
docker compose up --build
```

- Frontend: Vite, typicky port `5173`; po pridaní backendu: typicky port `3000`.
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

Grafiku vykresľuje zariadenie používateľa. Backend poskytuje a spracúva dáta.

- Pri pohybe objektov aktualizovať ich polohy priamo v 3D scéne. React a Zustand spravujú ovládanie a údaje zobrazené v paneloch.
- Textúry načítavať podľa potreby a výkonu zariadenia. Pri deaktivácii vrstvy zastaviť jej odbery a uvoľniť zdroje, ktoré už nepoužíva žiadna iná vrstva.
- Pri každom rozšírení scény skontrolovať plynulosť kamery a odozvu ovládania na PC aj mobile.

## 8. Vývojová roadmapa

Každá fáza má skončiť spustiteľnou verziou. Orientačné odhady pre jedného vývojára pri pravidelnom hobby vývoji sa počítajú od začiatku projektu. Po v0.3 ich spresniť podľa skutočného tempa, výkonu a dostupných zdrojov.

| Míľnik | Odhad od začiatku |
|---|---|
| Funkčný základ | 1–2 týždne |
| Vizuálne prepracovaná Zem | 3–6 týždňov |
| Zem a ISS | 1–2 mesiace |
| Prvé demo | 2–4 mesiace |
| Väčšina funkcií | 6–12 mesiacov |
| Všetkých 29 funkcií | 12–24 mesiacov alebo viac |

### v0.1 — Foundation

- [x] Repozitár a úvodná dokumentácia.
- [x] Založiť pnpm workspace s `apps/web`, nastaviť ESLint, Prettier a Docker Compose.
- [x] Responzívne menu a navigácia. Sprístupniť Earth a ďalších sedem modulov označiť ako pripravované.
- [x] Základný glóbus s vlastným podkladom, otáčaním a zoomom. Bez požiadavky na externý token.
- [x] Overiť spustenie na PC, návrat do menu a zdieľanie jedného glóbusu medzi obrazovkami.
- [ ] Na fyzickom mobile overiť dotykové ovládanie a opakované otváranie Zeme.

### v0.2 — Living Earth

- [ ] F01, F02, F23 a základ F29. Atmosféra, deň a noc, pauza, posun času a návrat na aktuálny čas.
- [ ] Overiť na dvoch zariadeniach výkon pri pohybe kamery, čas načítania a správanie po znížení kvality.
- [ ] Otvorenie odkazu obnoví rovnaký okamih a pohľad na Zem.

### v0.3 — Earth → ISS

- [ ] Hono, cache a GP dáta. F08–F09 pre ISS, jej stopa a čas platnosti výpočtu.
- [ ] Prechod Earth → Orbital bez opätovného načítania glóbusu. Používateľ môže kedykoľvek prerušiť presun kamery F25.
- [ ] Porovnať polohu s referenciou pri rovnakých vstupoch, otestovať neaktuálne dáta a zlyhanie siete.

### v0.4 — Prvý Atlas Moment

- [ ] Základy F13, F15, F19–F21. Vybrať miesto, nájsť prelet ISS, ukázať polohu Mesiaca a prehrať udalosť.
- [ ] Overiť čas zarovnania Mesiaca a pevného cieľa na jednom známom prípade.
- [ ] Základ F22 a rozšírenie F29. Jednu udalosť možno zdieľať a spustiť ako krátku sekvenciu s možnosťou zastavenia.

**Prvé demo je hotové**, keď používateľ prejde zo Zeme k ISS, vyberie miesto, nájde prelet a prehrá ho zo zdieľaného odkazu. Pri aktualizovanej dráhe upozorniť, že sa predikcia mohla zmeniť.

### v0.5 — Orbital, Sky a Solar System

- [ ] Rozšíriť F08–F09 o katalógy a filtre, doplniť F10–F11.
- [ ] Dokončiť F12–F17 pre astronomické objekty. Overiť výkon, mierky, polohu pozorovateľa a ručné ovládanie.

### v0.6 — Aviation a Maritime

- [ ] F05–F07 a dopravná časť F14. Pre každý zdroj samostatne overiť povolenia, pokrytie, denný rozpočet dopytov a výpadky.
- [ ] Ak je archivácia povolená, začať obmedzený zber pre F24. Pri chýbajúcom zdroji pokračovať nezávislými funkciami.

### v0.7 — Living Environment

- [ ] F04 a potom F03. Otestovať čas platnosti predpovede, prenos dát a výkon animovaného vetra na mobile.

### v0.8 — Moments a Director

- [ ] Dokončiť F18–F22 a F25. Overiť výpočty zatmení, vyhľadávanie tranzitov a zarovnaní v okolí, prechody medzi scénami a prerušenie sekvencií.

### v0.9 — Spoločné nástroje

- [ ] F24 a F26–F29. Otestovať medzery v histórii, vyhľadávanie, jednotky, mierku a neplatné odkazy.

### v1.0 — Vydanie

- [ ] Prejsť kritériá § 11 vrátane overenia licencií, výkonu a nákladov na nasadenie. Nevyriešené závislosti výslovne pomenovať a dohodnúť každú zmenu rozsahu.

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

Začať iba fázou **v0.1 — Foundation**. Už v nej otestovať základný glóbus. Vo v0.2 doladiť jeho vizuálnu kvalitu. Neimplementovať naraz všetkých 29 funkcionalít.

Najdôležitejšie odlišovacie funkcionality výsledného produktu sú **Atlas Moments (F20), Reverse Photography (F21), Atlas Director (F22) a Reality Jump (F25)**. Ich kvalita je dôležitejšia než pridávanie ďalších nesúvisiacich vrstiev.

---

*ATLAS — Project Specification v1.1*
