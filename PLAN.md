# ATLAS development plan

ATLAS is a browser-based 3D observatory for exploring Earth and space, simulating events and planning observations. The first demo follows the ISS from Earth, finds a pass over a chosen location and plays it from a shared link.

**Current state · v0.4 complete.** The menu at `/`, Earth at `/earth`, the ISS in Orbital at `/orbital` and its Moments at `/orbital/moments` work locally, checked on desktop and in mobile emulation. v0.3 was also checked on a physical phone, v0.4 not yet. The clock can pause, change speed and seek, daylight follows it, and a shared link reopens the same time and view, or an ISS pass, on another device. The [startup budget](docs/architecture.md#extension-points) is met in emulation; the production build has not been timed on a physical phone. Clouds and city lights are illustrative, except close to the ISS and famous places, which stream daily clouds and a sharper surface from NASA GIBS. A scheduled job publishes ISS elements to the `data` branch. No deployment or server exists yet.

**Next work.** In v0.4 the [F13](docs/plan/sky.md#f13-sky-mode) observer is done: one press or a tap on the globe sets a place, and the direction to any object is calculated from it. The [F15](docs/plan/solar-system.md#f15-moon--planets) Moon is calculated for the same observer. [F20](docs/plan/moments.md#f20-atlas-moments) added Moments, now a part of Orbital: ISS passes over the observer, their distance from the Moon, a sky chart and a replay. [F19](docs/plan/moments.md#f19-astronomical-calendar) made it a calendar with a choice of time zone. [F29](docs/plan/shared.md#f29-scene-sharing) links open a pass or an event again. The v0.4 exit check passed on 1 January 2027: a link reopens a transit of the Moon that was filmed in 2003. Next is v0.5, starting with the satellite groups of [F08](docs/plan/orbital.md#f08-satellite-tracking). In v0.3, [F09](docs/plan/orbital.md#f09-orbital-mechanics), the [F08 ISS view](docs/plan/orbital.md#f08-satellite-tracking) and the [F25](docs/plan/shared.md#f25-reality-jump) follow camera were finished: Orbital shows the station, its orbit and a ground track with clock times. The camera flies to the ISS and follows it until the globe is dragged. A click on the ISS opens a 3D model of the station with facts. [F30 Famous places](docs/plan/earth.md#f30-famous-places) added 17 landmarks to Earth with icons, flights, texts, photos and 3D models. The v0.3 exit check passed on a physical phone on 25 December 2026, with simulated old and missing snapshots. Keep the existing menu framing, stable first render and reversible transition.

## How to use this plan

1. Read [AGENTS.md](AGENTS.md), the relevant milestone and the [shared rules](#shared-rules).
2. Open one feature below. Follow its input links only as needed. Implement the checklist items for the requested milestone. Later items describe future scope.
3. Run the relevant verification cases and project checks. Tick only verified work. Record any blocker beside the affected item. Update the current state when a milestone changes.

## Scope for 1.0

Version 1.0 answers one question well: what is above me, when can I see it and where should I look. It ships four modules — Earth, Orbital, Sky and Moments — as a public static site without an always-on server.

Features [after 1.0](#after-10) keep their entries for later planning. Checklist items tagged **Later** belong there too. Do not start them before 1.0 without approval. Feature IDs are stable: F10 merged into F08, F16 merged into F15, and F22, F24, F27 and F28 were dropped (see [scope limits](#scope-limits)).

## Features

- **[Earth](docs/plan/earth.md)** — [F01 Realistic Earth](docs/plan/earth.md#f01-realistic-earth) · [F02 Day & Night](docs/plan/earth.md#f02-day--night) · [F30 Famous places](docs/plan/earth.md#f30-famous-places)
- **[Orbital](docs/plan/orbital.md)** — [F08 Satellite Tracking](docs/plan/orbital.md#f08-satellite-tracking) · [F09 Orbital Mechanics](docs/plan/orbital.md#f09-orbital-mechanics)
- **[Sky](docs/plan/sky.md)** — [F12 Stars & Constellations](docs/plan/sky.md#f12-stars--constellations) · [F13 Sky Mode](docs/plan/sky.md#f13-sky-mode) · [F14 Above Me](docs/plan/sky.md#f14-above-me)
- **[Solar System](docs/plan/solar-system.md)** — [F15 Moon & Planets](docs/plan/solar-system.md#f15-moon--planets), used by Sky and Moments
- **[Moments](docs/plan/moments.md)** — [F19 Astronomical Calendar](docs/plan/moments.md#f19-astronomical-calendar) · [F20 Atlas Moments](docs/plan/moments.md#f20-atlas-moments)
- **[Shared tools](docs/plan/shared.md)** — [F23 Time Machine](docs/plan/shared.md#f23-time-machine) · [F25 Reality Jump](docs/plan/shared.md#f25-reality-jump) · [F29 Scene Sharing](docs/plan/shared.md#f29-scene-sharing)

### After 1.0

- **Earth** — [F03 Global Weather](docs/plan/earth.md#f03-global-weather) with Open-Meteo · [F04 Aurora](docs/plan/earth.md#f04-aurora)
- **[Aviation](docs/plan/aviation.md)** — [F05 Live Aircraft Tracking](docs/plan/aviation.md#f05-live-aircraft-tracking) · [F06 Aircraft Inspector](docs/plan/aviation.md#f06-aircraft-inspector)
- **[Maritime](docs/plan/maritime.md)** — [F07 Live Vessel Tracking](docs/plan/maritime.md#f07-live-vessel-tracking)
- **Orbital** — [F11 Space Missions](docs/plan/orbital.md#f11-space-missions)
- **Solar System** — [F17 Solar System Explorer](docs/plan/solar-system.md#f17-solar-system-explorer)
- **Moments** — [F18 Eclipse Simulator](docs/plan/moments.md#f18-eclipse-simulator) · [F21 Reverse Photography](docs/plan/moments.md#f21-reverse-photography)
- **Shared tools** — [F26 Universal Search](docs/plan/shared.md#f26-universal-search)

## Milestones

Each row ends in a runnable build. A feature can span releases. Its checklist tracks completion.

| Version                | Work in order                                                                               | Exit check                                                                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.1 Foundation         | Workspace, Docker, menu, F01 baseline                                                       | Done. One canvas survives menu returns. Checked on desktop, mobile emulation and a Galaxy S24.                                                              |
| 0.2 Living Earth       | F23 → F02 → F01 quality → F29 Earth links → startup budget. Show only working menu modules. | Done. Pause or seek, then open the link on another device through Docker on the local network with the same lighting and view. Startup stays within budget. |
| 0.3 Earth to ISS       | Scheduled orbital snapshot → F09 → F08 ISS → F25                                            | Done. Follow the ISS, interrupt movement and inspect a time-stamped ground track. Verify stale and missing snapshots.                                       |
| 0.4 First Atlas Moment | F13 observer → F15 Moon → F20 passes → F19 calendar → F29                                   | Done. Complete the shared pass demo. Verify one known Moon alignment.                                                                                       |
| 0.5 Sky                | F08 groups and debris → F12 → F13 sky view → F15 planets and rendering → F14                | Filter satellites, switch to a local sky and list what is above an observer.                                                                                |
| 0.6 Moments            | F20 transit search → F25 across scenes → F29 across modules                                 | Validate one transit geometry, move between scenes at one shown time and reopen a shared view in every module.                                              |
| 1.0 Release            | Static deployment → [release checks](#release-checks)                                       | All four modules and approved scope verified on the public site.                                                                                            |

Give F20 and F25 priority over new layers. Original solo estimates from project start were 1–2 weeks for the foundation, 3–6 weeks for Earth, 1–2 months for ISS and 2–4 months for the demo. Reassess after v0.3.

## Shared rules

- **Navigation.** The menu lists working modules and at most one next planned module. Support direct routes, module switching, return to menu and shared settings. Earth and Orbital reuse one globe, as will Aviation and Maritime. Preserve camera, selection and time where compatible. Moments orchestrates existing views.
- **Rendering.** Earth-based modules share the Cesium globe. Sky and the later Solar System Explorer use a separate Three.js scene loaded only on their routes. Both scenes read the same clock and domain results.
- **Time.** Keep one UTC instant and display the time zone. Each layer separately identifies LIVE (latest observation), REPLAY (recorded samples) or SIMULATION (computed values and predictions). Current ISS coordinates are SIMULATION. Mark static illustrations explicitly. Never invent future traffic positions.
- **Trust.** Expose source, units, measurement or model epoch, retrieval time, validity and uncertainty as applicable. Mark stale or unavailable layers. A failure in one source must leave the rest usable. See the [API draft and provider notes](docs/api.md).
- **Accuracy.** Keep calculations independent of WebGL. State frame, units and height reference at boundaries. Check numerical work with reproducible inputs, an independent reference and justified tolerances. Geometric visibility alone cannot establish real observing conditions.
- **Interface.** Use English, a dark cinematic scene and readable controls. Support desktop side panels and timeline, touch gestures and compact bottom panels, keyboard operation and reduced motion.
- **Performance.** Aim for 60 FPS on suitable desktops and 30–60 on suitable phones. Initial startup targets, to confirm in v0.2: on a mid-range phone with Fast 4G throttling the menu responds within 3 s and Earth appears within 6 s, with at most 8 MB transferred before the first reveal. Track transferred bytes in the e2e suite. Measure before adding workers. Adapt resolution, effect quality and object density with manual overrides. Stop inactive subscriptions and release unused scene resources.

## Scope limits

Keep a €0 hosting and data target. Develop and test with Docker on the local network. Deploy the static site before 1.0 to a free host that serves `index.html` for direct routes, after the host is approved. Before 1.0, run no always-on server: publish provider data as snapshots from scheduled jobs and call free browser-friendly APIs directly. Do not silently drop a feature if a provider is unavailable. Continue independent work and request approval for scope changes.

Excluded unless scope changes:

- Guided camera sequences (F22), built for v0.4 and removed. Historical replay and continuous traffic collection (F24), measurement tools (F27) and object comparison (F28).
- Live cloud cover, detailed terrain, buildings, borders, city and time-zone map layers. The name and outline of the country under the pointer are in scope.
- Cockpits, onboard satellite or ISS views, satellite coverage maps, What If Mode, Invisible Earth and Multiverse View.
- Cosmic Photographer, photo editing or artistic render exports, Discovery Passport, soundtracks, ambient audio, Ambient Display and live wallpaper.
- Favorites, event notifications, accounts, AI integrations, native apps, PWA, Raspberry Pi hosting and paid services.

## Release checks

- [ ] Every 1.0 checklist item is tested or has an explicitly approved and documented scope change. All four modules open from the menu or from Orbital.
- [ ] A clean checkout starts with Docker Compose. README covers configuration, startup, deployment and all required credits.
- [ ] Reference calculations, failure handling, stale snapshots and source labels pass. No secrets reach the client.
- [ ] Verify keyboard, touch, animation, quality settings, startup budget and performance on real desktop, tablet and phone hardware.
- [ ] Check source licenses and redistribution terms before each data source goes public. Confirm scheduled jobs respect provider request limits.
