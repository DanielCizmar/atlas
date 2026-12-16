# How ATLAS renders Earth

The browser owns the entire v0.1 experience. A single WebGL canvas stays mounted while React Router switches between the module menu (`/`) and the Earth viewer (`/earth`).

```mermaid
flowchart LR
  Menu["Menu /"] --> App["App · React Router"]
  Earth["Earth /earth"] --> App
  App --> View["GlobeView"]
  View --> Scene["CesiumWidget"]
  Texture["Local NASA imagery"] --> Scene
  Scene -->|Camera stops| Format["WGS84 formatting"]
  Format --> Readout["Coordinate readout"]
```

## Boundaries

| Location under [apps/web/src](../apps/web/src)           | Responsibility                                               |
| -------------------------------------------------------- | ------------------------------------------------------------ |
| [app](../apps/web/src/app)                               | Routing, page composition and module availability            |
| [features/earth](../apps/web/src/features/earth)         | Viewer controls and camera readout                           |
| [scenes/globe](../apps/web/src/scenes/globe)             | Cesium lifecycle, lighting, camera and image loading         |
| [domain/coordinates](../apps/web/src/domain/coordinates) | Formatting and tests independent of React, the DOM and WebGL |

## Rendering decisions

- **One canvas.** The menu uses a fixed camera and illustrative lighting. Entering Earth enables interaction and resets the camera. The scene adapter owns the widget and cleans up its resize observer when unmounted.
- **Render on demand.** Cesium redraws on scene changes. The UI receives WGS84 latitude and longitude in degrees when the camera stops. Heights passed to Cesium are in metres.
- **Local assets.** Vite serves the same Cesium asset paths in development and production. The single global texture keeps setup simple and limits detail at high zoom. A static host must route direct requests for `/earth` to `index.html`.
- **Failure handling.** The menu loads independently of Cesium. If imagery or WebGL initialization fails, the user can still navigate back from Earth.

## Extension points

Introduce the UTC simulation clock in `domain/time` for v0.2. Keep time selection independent from data provenance. A position calculated for the current time still belongs to the simulation layer.

For v0.3, add `apps/api` for Hono routes, provider keys and cached orbital elements. Put shared request and response schemas in `packages/contracts` once both clients need them. Orbital, Aviation and Maritime will attach layers to the same globe.

See the [full roadmap](../ATLAS_SPECIFICATION.md) for all eight modules.
