# ATLAS API draft

**Proposed names only.** Version 1.0 runs without an always-on server. Scheduled jobs publish provider data as static snapshots, and the browser calls free APIs directly where their terms allow. Add a server API only after 1.0, for a feature that needs secrets, a shared cache or a provider without browser access.

## Static data snapshots

The [Orbits workflow](../.github/workflows/orbits.yml) runs every 6 hours. It fetches the ISS elements from CelesTrak, validates them with the same parser as the app and commits them to the `data` branch, which holds only generated files. Any other answer than usable, newer elements fails the run and leaves the last snapshot in place. GitHub then notifies the person who last edited the schedule. The job never retries and asks at most once per two hours, as [CelesTrak requires](https://celestrak.org/usage-policy.php).

The app reads snapshots from its own origin. The future deployment has to copy the branch into the site. Until then, the Vite development and preview servers forward `/data/orbits` to the branch on GitHub, so local work needs internet access but no download step. `pnpm orbits FILE` runs the job by hand. Only the first path exists so far, and it carries only the ISS until v0.5.

| Path                         | Contents                                                    | Refresh           | Used by   |
| ---------------------------- | ----------------------------------------------------------- | ----------------- | --------- |
| `/data/orbits/stations.json` | GP records in OMM JSON with epochs, including the ISS       | Every 6 hours     | F08–F09   |
| `/data/orbits/{group}.json`  | Catalogue groups such as Starlink, GPS, Galileo and debris  | Daily             | F08       |
| `/data/weather/{field}.json` | Coarse global grid with units, model, issue and valid times | A few times a day | F03 later |
| `/data/aurora/latest.json`   | Forecast grid with issue time and validity                  | Every 30 minutes  | F04 later |

The browser computes positions with [satellite.js](https://github.com/shashwatak/satellite-js/blob/develop/docs/docs/intro.md) and advances the clock without requests. Each file uses the `{ data, meta }` shape below. GitHub can delay scheduled runs, and disables them in public repositories after 60 days without activity, so the client always shows snapshot age and handles stale elements as F09 describes.

Keep solar lighting, star projection, [astronomical calculations](https://github.com/cosinekitty/astronomy/blob/master/source/js/README.md), event searches, camera moves and URL encoding local. Share domain results across modules. No user account or scene storage is required.

## Proposed reads after 1.0

Use same-origin `GET /api/v1` with the paths below only when a direct browser request is not allowed. Braces identify path parameters. Query names are provisional.

| Path                 | Query        | Returns                                            | Used by  |
| -------------------- | ------------ | -------------------------------------------------- | -------- |
| `/launches`          | `from`, `to` | Launch windows, status and mission details         | F11      |
| `/aircraft`          | `bbox`       | Latest regional observations                       | F05, F14 |
| `/aircraft/{icao24}` | —            | Aircraft metadata and any verified flight details  | F06      |
| `/vessels`           | `bbox`       | Latest AIS positions and available vessel metadata | F07      |
| `/places`            | `q`, `limit` | Place matches with coordinates                     | F26      |

## Contract conventions

- Use UTC ISO 8601 timestamps. Ranges include `from` and exclude `to`. Use WGS84 `bbox=west,south,east,north` in degrees. Split boxes that cross 180°. Bound areas, date ranges, result counts and supported field values.
- Return `{ data, meta }`. Include `source`, `fetchedAt`, freshness and attribution in `meta`. Preserve measurement time per observation, the element epoch per orbit and forecast issue and validity times. Never replace those times with the snapshot or cache refresh time.
- Use typed IDs such as `satellite:25544`. Preserve identifiers as strings, including leading zeroes. State units and altitude reference explicitly. Keep unavailable fields null. An empty successful search returns an empty list.
- Return `{ error: { code, message } }` for failures. Distinguish invalid input (400), unknown object (404), quota limit (429 with retry guidance) and unavailable source (503). Serve stale data only where allowed and clearly flagged.
- Validate provider responses in the snapshot job with the parser that the app uses, and client inputs in any future server. Keep secrets out of the browser and the published snapshots. Test with local fixtures for valid, empty, stale, malformed, rate-limited and offline responses.

## Provider candidates

These are leads from the 16 December 2026 planning review, with Open-Meteo added on 21 December 2026. Recheck access, geographic coverage, attribution, display, redistribution and retention terms before integration.

- **Orbits** — [CelesTrak GP](https://celestrak.org/NORAD/documentation/gp-data-formats.php) with explicit `FORMAT=JSON`, fetched by the snapshot job no more often than CelesTrak permits. Accept catalogue IDs beyond five digits. Choose a separate launch schedule provider for F11.
- **Weather** — [Open-Meteo](https://open-meteo.com/en/docs) for F03. The free tier is for non-commercial use, has daily and hourly call limits and requires CC BY 4.0 attribution. A request for many locations counts as several calls, so fetch coarse global grids in the snapshot job and keep browser requests small and regional.
- **Aurora** — [NOAA OVATION](https://services.swpc.noaa.gov/json/ovation_aurora_latest.json) for F04, prepared as a small grid by the snapshot job.
- **Aircraft** — [adsb.lol](https://www.adsb.lol/docs/open-data/api) listed ODbL 1.0 and 500 anonymous requests per IP per day at review time. A 10-second polling interval would exhaust that in roughly 83 minutes, and a shared server would spend one quota for all visitors. Prefer direct browser requests if CORS and the terms allow them. Check the [OpenSky terms](https://opensky-network.org/about/terms-of-use) and obtain written permission for operational use before relying on that alternative.
- **Vessels** — Evaluate [Digitraffic](https://www.digitraffic.fi/en/marine-traffic/) for a Finnish pilot. [AISStream](https://aisstream.io/account) had paused new registrations and keys at review time.
- **Other catalogues** — Select and credit star, constellation, meteor shower, mission and place data before enabling the dependent feature.
