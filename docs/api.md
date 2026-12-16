# ATLAS API draft

**Proposed names only.** v0.1 runs entirely in the browser. Introduce the first route for the ISS in v0.3. Add each subsequent route with its [feature](../PLAN.md#features) after confirming provider access.

## Proposed reads

Use same-origin `GET /api/v1` with the paths below. Braces identify path parameters. Query names are provisional.

| Path                             | Query                               | Returns                                                                 | Used by  |
| -------------------------------- | ----------------------------------- | ----------------------------------------------------------------------- | -------- |
| `/satellites/{noradId}/elements` | —                                   | One GP record in OMM JSON with its epoch                                | F08–F09  |
| `/satellites`                    | `group`, `orbitClass`, `cursor`     | Catalogue page including available orbital elements. Debris is a group. | F08–F10  |
| `/launches`                      | `from`, `to`                        | Launch windows, status and mission details                              | F11      |
| `/aircraft`                      | `bbox`                              | Latest regional observations                                            | F05, F14 |
| `/aircraft/{icao24}`             | —                                   | Aircraft metadata and any verified flight details                       | F06      |
| `/vessels`                       | `bbox`                              | Latest AIS positions and available vessel metadata                      | F07      |
| `/aurora`                        | `at`                                | Forecast grid and validity                                              | F04      |
| `/weather`                       | `field`, `at`, `bbox`, `resolution` | Field grid, units and missing-value mask                                | F03      |
| `/history/{kind}/{id}/coverage`  | —                                   | Recorded intervals and gaps                                             | F24      |
| `/history/{kind}/{id}/samples`   | `from`, `to`, `cursor`              | Ordered observations within permitted retention                         | F06, F24 |
| `/places`                        | `q`, `limit`                        | Place matches with coordinates                                          | F26      |

For the first ISS request, `GET /api/v1/satellites/25544/elements` returns elements. The browser computes positions with [satellite.js](https://github.com/shashwatak/satellite-js/blob/develop/docs/docs/intro.md). It can advance the clock without one request per frame.

Keep solar lighting, star projection, [astronomical calculations](https://github.com/cosinekitty/astronomy/blob/master/source/js/README.md), event searches, camera moves, measurements, comparisons and URL encoding local. Share domain results across modules. No user account or scene storage is required.

## Contract conventions

- Use UTC ISO 8601 timestamps. Ranges include `from` and exclude `to`. Use WGS84 `bbox=west,south,east,north` in degrees. Split boxes that cross 180°. Bound areas, date ranges, result counts and supported field values.
- Return `{ data, meta }`. Include `source`, `fetchedAt`, freshness and attribution in `meta`. Preserve measurement time per observation, the element epoch per orbit and forecast issue and validity times. Never replace those times with the cache refresh time.
- Use typed IDs such as `satellite:25544`. Preserve identifiers as strings, including leading zeroes. State units and altitude reference explicitly. Keep unavailable fields null. An empty successful search returns an empty list.
- Return `{ error: { code, message } }` for failures. Distinguish invalid input (400), unknown object (404), quota limit (429 with retry guidance) and unavailable source (503). Serve stale cache only where allowed and clearly flagged.
- Validate both client inputs and provider responses with Zod. Keep secrets server-side. Share cache and quota accounting across clients. Test with local fixtures for valid, empty, stale, malformed, rate-limited and offline responses.

## Provider candidates

These are leads from the 16 December 2026 planning review. Recheck access, geographic coverage, attribution, display, redistribution and retention terms before integration. Keep unapproved recording disabled.

- **Orbits** — [CelesTrak GP](https://celestrak.org/NORAD/documentation/gp-data-formats.php) with explicit `FORMAT=JSON`. Accept catalogue IDs beyond five digits. Choose a separate launch schedule provider for F11.
- **Aircraft** — [adsb.lol](https://www.adsb.lol/docs/open-data/api) listed ODbL 1.0 and 500 anonymous requests per IP per day at review time. A 10-second polling interval would exhaust that in roughly 83 minutes. Check the [OpenSky terms](https://opensky-network.org/about/terms-of-use) and obtain written permission for operational use before relying on that alternative.
- **Vessels** — Evaluate [Digitraffic](https://www.digitraffic.fi/en/marine-traffic/) for a Finnish pilot. [AISStream](https://aisstream.io/account) had paused new registrations and keys at review time.
- **Environment** — Evaluate [NOAA OVATION](https://services.swpc.noaa.gov/json/ovation_aurora_latest.json) for aurora and [NOAA NOMADS](https://nomads.ncep.noaa.gov/) for weather. Prepare small grids outside the browser.
- **Other catalogues** — Select and credit star, constellation, meteor shower, mission and place data before enabling the dependent feature.
