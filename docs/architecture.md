# How ATLAS renders Earth

The browser owns the entire experience. A single WebGL canvas stays mounted while React Router switches between the module menu (`/`), Earth (`/earth`) and Orbital (`/orbital`).

```mermaid
flowchart LR
  Menu["Menu /"] --> App["App · React Router"]
  Earth["Earth /earth"] --> App
  App --> View["GlobeView"]
  View --> Scene["CesiumWidget"]
  Texture["Local day, night and cloud maps"] --> Scene
  Scene -->|Camera stops| Format["WGS84 formatting"]
  Format --> Readout["Coordinate readout"]
```

## Boundaries

| Location under [apps/web/src](../apps/web/src)           | Responsibility                                                                                             |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| [app](../apps/web/src/app)                               | Routing, page composition and module availability                                                          |
| [features/earth](../apps/web/src/features/earth)         | Camera readout, famous places and sharing                                                                  |
| [scenes/globe](../apps/web/src/scenes/globe)             | Cesium lifecycle, lighting, camera and image loading                                                       |
| [features/orbital](../apps/web/src/features/orbital)     | ISS readout, data loading and explanations when no position is available                                   |
| [features/viewer](../apps/web/src/features/viewer)       | Controls and display quality shared by the globe modules                                                   |
| [features/time](../apps/web/src/features/time)           | Playback, speed, date picker and a draggable UTC ruler                                                     |
| [domain/coordinates](../apps/web/src/domain/coordinates) | Formatting and tests independent of React, the DOM and WebGL                                               |
| [domain/astronomy](../apps/web/src/domain/astronomy)     | Sun position from Astronomy Engine, checked against the NOAA equations                                     |
| [domain/orbit](../apps/web/src/domain/orbit)             | Orbit record validation, SGP4 position, orbit path and ground track, checked against NASA's ISS trajectory |
| [domain/time](../apps/web/src/domain/time)               | Simulation clock, UTC formatting and ruler ticks, tested with a fake time source                           |
| [domain/share](../apps/web/src/domain/share)             | Versioned scene links: encoding, validation and bounds                                                     |

## Rendering decisions

- **One canvas.** Selecting Earth moves the camera from the menu composition to the explorer. The camera, canvas position and lighting share one easing curve in Cesium's `preUpdate` event. Returning to the menu starts from the current view, even mid-transition. Reduced motion skips the transition. The scene adapter removes its animation listener and resize observer when unmounted.
- **Render on demand.** Cesium redraws on scene changes. The UI receives WGS84 latitude and longitude in degrees when the camera stops. Heights passed to Cesium are in metres.
- **Globe edge.** The menu draws the blue halo in CSS behind the canvas. Cesium's anti-aliasing blends edge pixels with black but leaves them opaque, so a CSS mask dissolves the globe's edge into the halo. The mask and the halo fade out together on entry to Earth.
- **Local assets.** Vite serves the same Cesium asset paths in development and production. The [globe material](../apps/web/src/scenes/globe/earth.glsl) combines three equirectangular maps and an optional water mask. The explorer lights Earth with the Sun's Earth-fixed direction for the clock's instant, recomputed after 10 s of simulated time. The menu keeps a fixed art-directed light, and transitions turn the light between the two along a great circle. The surface element exposes the subsolar point in `data-subsolar` for tests.
- **Water and quality.** In the explorer, a Natural Earth coastline and lake mask confines sun glint and sky reflection to open water, and clouds dim both. The atmosphere brightens over the day side and warms at the terminator. If the mask fails to load, the shader estimates water from the day map, as the menu always does. The display quality setting is stored in `localStorage` as `atlas.quality`. Auto uses the pixel budget below, High raises it by 60 % and Low renders at one CSS pixel per pixel without glint, reflection or day-side haze. Cesium marks its canvas `image-rendering: pixelated`, which undoes supersampling when the browser scales it, so `createGlobe` turns smoothing back on. Image detail is limited at high zoom. A static host must route direct requests for `/earth` to `index.html`.
- **Scene links.** `/earth?v=1&t=2026-12-21T20:50:12Z&at=48.15,17.11,9000` opens Earth paused at that UTC second, with the camera at 48.15° N, 17.11° E and 9,000 km above the ellipsoid. `t=now` follows the reader's clock instead. A shared view frames the entrance transition, and the query is then removed from the address bar so a reload does not freeze the clock again. Invalid fields fall back to defaults with a notice. Links from a newer `v` are ignored as a whole. While tilt is disabled the camera always looks straight down with north up, so v1 stores no orientation. Playback speed is not shared. Clipboard and Web Share need HTTPS or localhost, so the panel always shows the link for manual copying.
- **Countries.** `scenes/globe/countryHighlight.ts` names and outlines the country under the pointer, or under a tap on touch screens, in HTML and SVG above the canvas. Pointer moves do not redraw the globe, and dragging hides the highlight. `domain/countries` finds the country from simplified outlines and lets small countries react from nearby. Countries too small to outline on screen get a ring. The data loads on the first explorer visit that needs it, and Earth works without it. Earth's choices are stored in `localStorage` as `atlas.countryNames` and `atlas.countryOutlines`.
- **Places.** `features/earth/places.ts` holds each famous place with its position, icon, text and source. `scenes/globe/placeLayer.ts` draws the icons in HTML above the canvas and drops those that would overlap, earlier places first. The icons let the pointer through, so the canvas decides what was clicked and dragging can start on top of one. `/earth/<id>` opens a place on the same canvas: `scenes/globe/placeView.ts` flies the camera down to about 450 km, tilts it and turns it around the place. It streams the same surface, clouds and city lights as the station view, with the clouds thinned by the `clearing` uniform. Loading does not hold up the flight. `warmTiles.ts` compiles the globe shaders for streamed imagery beforehand with empty local images, so Earth requests nothing from NASA until a place opens. If the place is dark, the panel offers the next morning on the shared clock. A place link carries the time but no camera. The icons turn off in Display, stored as `atlas.places`. Each place has a photo in `public/photos`, credited in `features/earth/photos.ts`: a small file loads when the place opens and the large one when the photo is enlarged. A missing photo leaves only the text. Every place also has a 3D model in `public/models/places`, each between 0.2 and 2.5 MB. `placeModel.ts` stands it on the ground about 130 km large, so it is a symbol and not to scale. It loads during the flight, compiles its shaders after the landing and then grows out of the ground in place of the icon. Sunlight on it follows the clock, with enough ambient light to see it at night. If it cannot load, the icon stays.
- **Startup.** Cesium starts and builds its first tiles behind a hidden surface while the maps download. The menu loads the regional detail first and the water mask after the reveal; a direct visit to `/earth` does the opposite. Maps are decoded with `createImageBitmap`, because WebGL decodes an `<img>` again on the main thread. Cesium uploads a new image one frame after it is set, so the globe is revealed only after the second frame.
- **Orbits.** `domain/orbit` checks an OMM record and runs SGP4 with satellite.js. Positions are Earth-fixed kilometres and WGS84 degrees, altitude is above the ellipsoid and speed is in the inertial TEME frame. Tests compare one CelesTrak element set with NASA/JSC's own ISS trajectory from four days before its epoch to a week after it: within 25 km in position, almost all along the track and equal to about 3 s of flight, and 0.5 km in distance from Earth's centre. A reboost after the epoch would make it worse, so elements need regular updates.
- **Orbital.** `scenes/globe/orbitLayer.ts` draws the orbit and ground track as Cesium polylines, so Earth hides their far side, and the marker and clock times as HTML above the canvas. The orbit is a closed loop in the frame of the shown instant. The ground track covers half a revolution back and one ahead, with UTC times every 15 minutes. The layer redraws once the station has moved about a third of a pixel. At one day per second only the orbit stays, because the station would jump across the globe. Elements load on the first visit and again after an hour. The Display panel turns each line off, together with its legend. Country names and borders have their own settings here and start off.
- **Following.** `globe.follow` keeps the camera above the satellite at the height the user chose. The entrance flight and the follow step both read the position the orbit layer has just drawn, so the marker stays still on screen. When following starts or the clock jumps, the remaining distance eases out over the same time as other flights, or is cut under reduced motion. Moving the pointer more than 5 px while pressed releases the camera. Leaving Orbital does too.
- **Station up close.** `/orbital/iss` keeps the same canvas. `scenes/globe/stationView.ts` moves the camera into a frame at the station with forward, port and zenith axes, so the station stays still while Earth passes below. The orbit layer steps aside within 30 km. The model loads on the first visit: `iss.glb` or, on phones and small-memory devices, `iss-small.glb`. Direct light follows the Sun and fades in Earth's shadow, taken as a cylinder. Ambient light stands in for light reflected from Earth. Clock speeds above 1 minute per second are disabled here. `scenes/globe/surfaceTiles.ts` streams NASA's 500 m Blue Marble tiles only while this view or a famous place is open. The globe material reads them through Cesium's generated `computeDayColor`, an internal function to recheck when upgrading Cesium, and keeps the local map wherever a tile is missing. Phones stop one tile level earlier, and a clock faster than 10 seconds per second loads coarser tiles. `scenes/globe/detailTiles.ts` adds clouds and city lights from the same service, about 1 km per pixel or 2 km on phones. Each layer is one texture that wraps around a 72° × 36° window centred on the station, and a mask fades tiles in. Clouds are separated from NOAA-20 VIIRS daily pictures by brightness and warmth, for the clock's day or the latest complete one. Snow, sun glint and some bright desert can pass for cloud, and swath edges can show. Without a picture, such as in the polar night, the illustrative cloud map returns with smaller copies of its own shapes as detail. City lights load only where the Sun is low or down. The flight to the station waits until most of the view has loaded, for at most 5 s. Shaders compile before the flight, not during it: `warmLighting.ts` prepares Cesium's model lighting table in the background once Orbital opens, the model is drawn too small to see while the camera waits, and Cesium's fog is off because it doubles the globe's shader variants. Facts and their sources are in `features/orbital/stationFacts.ts`, each with the part it belongs to. The panel lists the parts as plain text, and pointing at a name marks its dot on the model. A missing model leaves the facts and the way back usable.
- **Failure handling.** The menu loads independently of Cesium. If imagery or WebGL initialization fails, the user can still navigate back from Earth.

## Menu textures

The globe fades in after the camera is positioned and Cesium finishes drawing the visible tiles. In the menu, larger displays load two optional WebP textures before that first reveal. Both cover 33.75° W to 56.25° E, from the equator to 78.75° N. The shader blends their edges into the global maps and fades back to global imagery on entry to Earth.

To reproduce the crops from the [credited originals](#credits), use pixel coordinates measured from the top left.

| Asset              | Source and preparation                                                                                                                                                                          |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cover-land.webp`  | Crop the 21,600 × 10,800 NASA map at (8775, 675) to 5400 × 4725. Resize to 3600 × 3150.                                                                                                         |
| `cover-masks.webp` | Crop each 8192 × 4096 map at (3328, 256) to 2048 × 1792. Stack the city mask over the cloud map's red channel. Use the same normalized city mask as the shader, `max(0, R - 0.68 * B - 0.025)`. |

Both use WebP quality 82. Small screens, browsers reporting at most 4 GB of device memory and failed detail requests use the global textures alone. Rendering accounts for display density with a ceiling of 2× and a pixel budget for supersampling.

## Extension points

One simulation clock from `domain/time` lives in `app/clock.ts` and survives route changes. It stores a UTC anchor, rate and pause state and derives the current instant from elapsed real time. The header and the Earth time bar read it; scenes will read it for lighting and positions. The supported range is 1900–2100 UTC. Keep time selection independent from data provenance. A position calculated for the current time still belongs to the simulation layer.

Before 1.0, deploy `apps/web/dist` to a free static host that serves `index.html` for direct routes such as `/earth`. Until then, measure the startup budget from the [shared rules](../PLAN.md#shared-rules) on the production build with throttling.

Measured on 22 December 2026 in desktop Chrome with an empty cache, 8.1 Mbit/s and 165 ms latency. The phone profile is 390 × 844 at 3× with a 4× CPU slowdown, not a physical phone.

| Profile | Menu ready  | Earth visible | Transferred before reveal |
| ------- | ----------- | ------------- | ------------------------- |
| Phone   | 0.8–1.1 s   | 5.6–5.8 s     | 3.8 MB                    |
| Desktop | about 0.5 s | 7.1–7.5 s     | 5.9 MB                    |

The e2e suite fails above 4.5 MB on the phone profile and 7 MB on desktop.

For v0.3, a scheduled workflow fetches orbital elements, validates them and publishes them as static JSON with the site. See the [snapshot draft](api.md#static-data-snapshots). The browser computes positions. Orbital attaches layers to the same globe. Aviation and Maritime will do the same after 1.0.

Sky and the later Solar System Explorer use a separate Three.js scene, loaded only on their routes. Cesium is built around one Earth ellipsoid and fits neither a planetarium view nor interplanetary distances. Both scenes read the same clock and `domain/` results but keep their own cameras. Keep the transition between them a deliberate cut or fade.

Add `apps/api` with Hono only after 1.0, when a feature needs secrets, a shared cache or a provider without browser access. Put shared schemas in `packages/contracts` once two workspaces need them. Keep provider adapters, cache and routes separate. Keep secrets in server-side configuration, exclude `.env` from Git and document required variables in `.env.example` when needed.

Use Zustand for shared UI state when necessary. Keep frame updates in the scene. Move expensive calculations into Web Workers after profiling. Keep large derived datasets outside Git and document how to rebuild them. See the [milestones](../PLAN.md#milestones).

## Development

Use [Docker Compose or pnpm](../README.md#run-locally). Stop Compose with `docker compose down` before using port 5173 for local Vite. For a phone on the same network, open `http://<computer-ip>:5173` if network settings allow it. Some sensors require a secure context.

From the repository root, run `pnpm test` for Vitest or `pnpm check` for formatting, lint, types, unit tests and the production build in `apps/web/dist`. Install Chromium once with `pnpm --filter @atlas/web exec playwright install chromium`. Run `pnpm test:e2e` after rebuilding to exercise the latest output.

## Credits

Earth imagery comes from [NASA's Blue Marble](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/) by Reto Stöckli and Robert Simmon, NASA Goddard Space Flight Center, with the MODIS teams and USGS. The [3,840 × 1,920 map](https://commons.wikimedia.org/wiki/File:Land_shallow_topo_2048.jpg) is served locally as WebP quality 82. [CesiumJS](https://github.com/CesiumGS/cesium) renders the globe.

The station and place views stream Blue Marble with shaded relief and bathymetry. We acknowledge the use of imagery provided by services from [NASA's Global Imagery Browse Services (GIBS)](https://earthdata.nasa.gov/gibs), part of NASA's Earth Science Data and Information System (ESDIS). The same views use its NOAA-20 VIIRS corrected reflectance for clouds and VIIRS City Lights 2012 for the night side.

The [water mask](../apps/web/public/textures/earth-water.webp) is 4,096 × 2,048 and rasterized from [Natural Earth](https://www.naturalearthdata.com/) 1:10m land and lakes, which are in the public domain. Rebuild it with [scripts/water_mask.py](../scripts/water_mask.py) using `pyshp` and Pillow.

[Country names and outlines](../apps/web/public/data/countries.json) also come from Natural Earth, from its 1:50m countries, simplified to 0.03°. They follow Natural Earth's view of disputed areas. Rebuild them with [scripts/countries.py](../scripts/countries.py), which lists the shortened names.

Solar System Scope created the [cloud map](https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_8k_earth_clouds.jpg) and [night map](https://commons.wikimedia.org/wiki/File:Solarsystemscope_texture_8k_earth_nightmap.jpg), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). ATLAS adjusts color, contrast and lighting in the globe shader. The menu combines the global maps with [regional crops](#menu-textures) from the original NASA and Solar System Scope files. The global night map is WebP quality 82 at 3,840 × 1,920. The global cloud map is the red channel of the 8K original, resized to 3,840 × 1,920 with Lanczos at WebP quality 60. The cloud and city light crops are converted to grayscale and packed together.

The orbit tests use one ISS element set from [CelesTrak](https://celestrak.org/) and rows of the [ISS trajectory](https://nasa-public-data.s3.amazonaws.com/iss-coords/current/ISS_OEM/ISS.OEM_J2K_EPH.txt) that NASA's Johnson Space Center publishes. [satellite.js](https://github.com/shashwatak/satellite-js) runs SGP4 under the MIT license.

The [ISS model](../apps/web/public/models) is NASA's IGOAL model from [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources), which are free and without copyright. It is simplified, and the mirrored source is corrected. Rebuild it with [scripts/iss_model.mjs](../scripts/iss_model.mjs).

The [photos of places](../apps/web/public/photos) come from [Wikimedia Commons](https://commons.wikimedia.org/) under public domain, CC0, CC BY or CC BY-SA terms. Authors, licences and links to the originals are in [photos.ts](../apps/web/src/features/earth/photos.ts) and appear with each photo. They are only resized, to 1,600 and 640 pixels on the longer side, and saved as WebP quality 80 and 78. Photos under CC BY-SA keep that licence, whatever licence covers the code.

The [landmark models](../apps/web/public/models/places) are prepared by [scripts/landmark_models.mjs](../scripts/landmark_models.mjs) from Sketchfab models published under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and found through the [Objaverse](https://huggingface.co/datasets/allenai/objaverse) catalogue. Authors and links are in [models.ts](../apps/web/src/features/earth/models.ts). The Colosseum, Stonehenge and a Great Wall tower are scans of the real places. The script crops and simplifies the models and adds a rim of earth to the scans. Models without a picture get colours and soft shading in their corners, stored for each point. It builds the pyramids and the pedestal of the Statue of Liberty itself from approximate dimensions. Models made from Google Maps data were left out, because their authors cannot license them.

The five landscapes (Machu Picchu, Mount Fuji, Kilimanjaro, Uluru and the Grand Canyon) are built from open data. [scripts/terrain_data.mjs](../scripts/terrain_data.mjs) downloads the heights and colours, and the model script cuts a round piece and exaggerates its relief 1.2 to 2 times. Heights come from [Copernicus DEM GLO-30](https://docs.sentinel-hub.com/api/latest/static/files/data/dem/resources/license/License-COPDEM-30.pdf), or from [USGS 3DEP](https://www.usgs.gov/faqs/what-are-terms-uselicensing-map-services-and-data-national-map) for the Grand Canyon. Colours come from [Sentinel-2](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice). Their required notices are in the About dialog and must stay there. Heights have about 30 m of detail, so sharp summits such as Huayna Picchu are lower and rounder than in reality.

The camera rests about 480 km from a model. `domain/framing/closeUp.ts` moves it farther where the model would not fit between the text and the controls, and its margins follow the sizes in `styles.css`. The station uses the same margins on phones. A screen up to 520 px high counts as a phone on its side at any width.
