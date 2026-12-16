# How ATLAS renders Earth

The browser owns the entire v0.1 experience. A single WebGL canvas stays mounted while React Router switches between the module menu (`/`) and the Earth viewer (`/earth`).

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

| Location under [apps/web/src](../apps/web/src)           | Responsibility                                               |
| -------------------------------------------------------- | ------------------------------------------------------------ |
| [app](../apps/web/src/app)                               | Routing, page composition and module availability            |
| [features/earth](../apps/web/src/features/earth)         | Viewer controls and camera readout                           |
| [scenes/globe](../apps/web/src/scenes/globe)             | Cesium lifecycle, lighting, camera and image loading         |
| [domain/coordinates](../apps/web/src/domain/coordinates) | Formatting and tests independent of React, the DOM and WebGL |

## Rendering decisions

- **One canvas.** Selecting Earth moves the camera from the menu composition to the explorer. The camera, canvas position and lighting share one easing curve in Cesium's `preUpdate` event. Returning to the menu starts from the current view, even mid-transition. Reduced motion skips the transition. The scene adapter removes its animation listener and resize observer when unmounted.
- **Render on demand.** Cesium redraws on scene changes. The UI receives WGS84 latitude and longitude in degrees when the camera stops. Heights passed to Cesium are in metres.
- **Local assets.** Vite serves the same Cesium asset paths in development and production. The [globe material](../apps/web/src/scenes/globe/earth.glsl) combines three equirectangular maps. The menu uses a fixed light direction independent of the UTC clock. Image detail is limited at high zoom. A static host must route direct requests for `/earth` to `index.html`.
- **Failure handling.** The menu loads independently of Cesium. If imagery or WebGL initialization fails, the user can still navigate back from Earth.

## Extension points

Introduce the UTC simulation clock in `domain/time` for v0.2. Keep time selection independent from data provenance. A position calculated for the current time still belongs to the simulation layer.

For v0.3, add `apps/api` for Hono routes, provider keys and cached orbital elements. Put shared request and response schemas in `packages/contracts` once both clients need them. Orbital, Aviation and Maritime will attach layers to the same globe.

See the [full roadmap](../ATLAS_SPECIFICATION.md) for all eight modules.
