# ATLAS

[![CI](https://github.com/DanielCizmar/atlas/actions/workflows/ci.yml/badge.svg)](https://github.com/DanielCizmar/atlas/actions/workflows/ci.yml)

**A 3D observatory for the web.** Explore Earth in your browser without an API key. Daylight follows a clock you can pause, speed up and share. Icons mark famous places: click one to fly there. Orbital shows the ISS, its orbit and when it will pass over each place on its track. Click the station to see it up close. Enter your coordinates under **Observer** to get its direction from where you are. Moments is a calendar of full Moons and of ISS passes over that place, with how close each comes to the Moon. Director plays a short flight from the day side of Earth to the station.

[Feature plan](PLAN.md) · [Architecture](docs/architecture.md) · [API draft](docs/api.md) · [Credits](docs/architecture.md#credits)

![ATLAS Earth preview and module menu](docs/preview.jpg)

## Run locally

```sh
docker compose up --build
```

Open [localhost:5173](http://localhost:5173) with WebGL 2 and select **Earth**, **Orbital**, **Moments** or **Director**. Drag to rotate and scroll or pinch to zoom. Daylight follows the Sun for the selected UTC time. Clouds and city lights are static images, except close to the ISS and famous places, where clouds come from recent satellite pictures. **Share** gives a link that reopens the same time and camera.

## Project structure

```text
apps/web/            React, TypeScript, Vite and CesiumJS
  src/app/           Routes and menu
  src/features/      Module controls
  src/scenes/        Globe, camera and shaders
  src/domain/        Calculations and coordinates
  public/            Local textures and icons
  e2e/               Playwright tests
docs/                Architecture, feature plans and API draft
```

A [scheduled workflow](docs/api.md#static-data-snapshots) keeps orbital data up to date. ATLAS 1.0 runs without an always-on server.

## Development

With Node.js 24 and pnpm 10.34.10, run `pnpm install --frozen-lockfile`, then `pnpm dev`. See [checks and browser setup](docs/architecture.md#development).

## License

The code is available under the [MIT license](LICENSE). Maps, borders and orbital data keep their own terms, listed in the [credits](docs/architecture.md#credits).
