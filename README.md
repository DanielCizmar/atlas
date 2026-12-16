# ATLAS

[![CI](https://github.com/DanielCizmar/atlas/actions/workflows/ci.yml/badge.svg)](https://github.com/DanielCizmar/atlas/actions/workflows/ci.yml)

**A 3D observatory for the web.** Explore Earth today. The first planned orbital demo will let you pick a location, find an ISS pass and share the view.

[Quick start](#quick-start) · [Architecture](docs/architecture.md) · [Project specification (Slovak)](ATLAS_SPECIFICATION.md)

![ATLAS module menu with a 3D view of Earth centered on Africa and Europe](docs/preview.jpg)

## Try the Earth viewer

Open **Earth**, drag to rotate, then scroll or pinch to zoom. The coordinates show the camera's position over Earth. **Reset view** returns to the starting point.

The current build uses a static NASA Blue Marble texture and local CesiumJS assets. It runs without a provider account or API key. The other seven modules are on the roadmap.

## Quick start

With Docker Compose, run this from the repository root.

```sh
docker compose up --build
```

Open [localhost:5173](http://localhost:5173) in a browser with WebGL 2. Source changes reload automatically. Run `docker compose down` to stop the service.

### Local development

Use Node.js 24 and pnpm 10.34.10. Stop the Docker service first if it occupies port 5173.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

| Command         | Purpose                                                      |
| --------------- | ------------------------------------------------------------ |
| `pnpm check`    | Check formatting, lint, type-check, run unit tests and build |
| `pnpm test`     | Run Vitest without a browser                                 |
| `pnpm build`    | Generate the static app in `apps/web/dist`                   |
| `pnpm test:e2e` | Test the built app in desktop and mobile layouts             |

For browser tests, run `pnpm --filter @atlas/web exec playwright install chromium` once. Run `pnpm check` before `pnpm test:e2e` so the tests use the latest build.

## Roadmap

| Milestone                | Focus                                                      |
| ------------------------ | ---------------------------------------------------------- |
| **0.1 · Foundation**     | Module menu, interactive globe and development workflow    |
| 0.2 · Living Earth       | Day and night, simulation clock and shareable camera views |
| 0.3 · Earth to ISS       | Orbital data, ground tracks and camera transitions         |
| 0.4 · First Atlas Moment | Find, play back and share a predicted ISS pass             |

## Credits

Earth imagery comes from [NASA's Blue Marble](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/) by Reto Stöckli and Robert Simmon, NASA Goddard Space Flight Center, with the MODIS teams and USGS. The [3,840 × 1,920 map](https://commons.wikimedia.org/wiki/File:Land_shallow_topo_2048.jpg) is served locally. [CesiumJS](https://github.com/CesiumGS/cesium) renders the globe.
