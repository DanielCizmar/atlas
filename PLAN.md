# ATLAS development plan

ATLAS is a browser-based 3D observatory for exploring Earth and space, simulating events and planning observations. The first demo follows the ISS from Earth, finds a pass over a chosen location and plays it from a shared link.

**Current state · v0.1.** The menu at `/` and Earth at `/earth` work locally. The clock shows UTC. Lighting, clouds and city lights are illustrative. No backend, live feed or recording service exists yet.

**Next work.** Check touch gestures and repeated menu returns on a physical phone. Then start v0.2 with [F23 Time Machine](docs/plan/shared.md#f23-time-machine). Keep the existing menu framing, stable first render and reversible transition.

## How to use this plan

1. Read [AGENTS.md](AGENTS.md), the relevant milestone and the [shared rules](#shared-rules).
2. Open one feature below. Follow its input links only as needed. Implement the checklist items for the requested milestone. Later items describe future scope.
3. Run the relevant verification cases and project checks. Tick only verified work. Record any blocker beside the affected item. Update the current state when a milestone changes.

## Features

- **[Earth](docs/plan/earth.md)** — [F01 Realistic Earth](docs/plan/earth.md#f01-realistic-earth) · [F02 Day & Night](docs/plan/earth.md#f02-day--night) · [F03 Global Weather](docs/plan/earth.md#f03-global-weather) · [F04 Aurora](docs/plan/earth.md#f04-aurora)
- **[Aviation](docs/plan/aviation.md)** — [F05 Live Aircraft Tracking](docs/plan/aviation.md#f05-live-aircraft-tracking) · [F06 Aircraft Inspector](docs/plan/aviation.md#f06-aircraft-inspector)
- **[Maritime](docs/plan/maritime.md)** — [F07 Live Vessel Tracking](docs/plan/maritime.md#f07-live-vessel-tracking)
- **[Orbital](docs/plan/orbital.md)** — [F08 Satellite Tracking](docs/plan/orbital.md#f08-satellite-tracking) · [F09 Orbital Mechanics](docs/plan/orbital.md#f09-orbital-mechanics) · [F10 Space Debris](docs/plan/orbital.md#f10-space-debris) · [F11 Space Missions](docs/plan/orbital.md#f11-space-missions)
- **[Sky](docs/plan/sky.md)** — [F12 Stars & Constellations](docs/plan/sky.md#f12-stars--constellations) · [F13 Sky Mode](docs/plan/sky.md#f13-sky-mode) · [F14 Above Me](docs/plan/sky.md#f14-above-me)
- **[Solar System](docs/plan/solar-system.md)** — [F15 Realistic Moon](docs/plan/solar-system.md#f15-realistic-moon) · [F16 Planetary Positions](docs/plan/solar-system.md#f16-planetary-positions) · [F17 Solar System Explorer](docs/plan/solar-system.md#f17-solar-system-explorer)
- **[Moments](docs/plan/moments.md)** — [F18 Eclipse Simulator](docs/plan/moments.md#f18-eclipse-simulator) · [F19 Astronomical Calendar](docs/plan/moments.md#f19-astronomical-calendar) · [F20 Atlas Moments](docs/plan/moments.md#f20-atlas-moments) · [F21 Reverse Photography](docs/plan/moments.md#f21-reverse-photography)
- **[Director](docs/plan/director.md)** — [F22 Cinematic Director](docs/plan/director.md#f22-cinematic-director)
- **[Shared tools](docs/plan/shared.md)** — [F23 Time Machine](docs/plan/shared.md#f23-time-machine) · [F24 Historical Replay](docs/plan/shared.md#f24-historical-replay) · [F25 Reality Jump](docs/plan/shared.md#f25-reality-jump) · [F26 Universal Search](docs/plan/shared.md#f26-universal-search) · [F27 Measurement Tools](docs/plan/shared.md#f27-measurement-tools) · [F28 Object Comparison](docs/plan/shared.md#f28-object-comparison) · [F29 Scene Sharing](docs/plan/shared.md#f29-scene-sharing)

## Milestones

Each row ends in a runnable build. A feature can span releases. Its checklist tracks completion.

| Version                  | Work in order                                                                 | Exit check                                                                                                                    |
| ------------------------ | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 0.1 Foundation           | Workspace, Docker, menu, F01 baseline                                         | One canvas survives menu returns. Desktop and mobile emulation checked. Physical phone pending.                               |
| 0.2 Living Earth         | F23 → F01 quality → F02 → F29 Earth links                                     | Pause or seek, then open a link on another device with the same lighting and view. Measure startup and camera motion on both. |
| 0.3 Earth to ISS         | First API and cache → F09 → F08 ISS → F25                                     | Follow the ISS, interrupt movement and inspect a time-stamped ground track. Verify stale and offline behavior.                |
| 0.4 First Atlas Moment   | F13 observer → F15 → F20 passes → F19 calendar → F21 fixed site → F22 and F29 | Complete the shared pass demo. Verify one known Moon alignment.                                                               |
| 0.5 Space                | Expand F09 and F08 → F10–F11 → F12–F16 astronomy → F25 travel → F17           | Filter satellites, switch to a local sky and visit a planet in either scale.                                                  |
| 0.6 Traffic              | F05 → F06 and F07 → F14 aircraft. Start F24 collection only if permitted.     | Each supported regional feed handles gaps and quotas independently.                                                           |
| 0.7 Environment          | F04 → F03                                                                     | Inspect aurora and weather for valid times. Measure bandwidth and animated wind cost.                                         |
| 0.8 Moments and Director | F18 → F19 → F20 transit search → F21 location search → F25 and F22            | Validate event geometry and interrupt a sequence spanning scenes.                                                             |
| 0.9 Tools                | F24 → F26 → F27 → F28 → F29 across modules                                    | Recover a recorded track, locate and compare objects, reopen a shared view.                                                   |
| 1.0 Release              | [Release checks](#release-checks)                                             | All eight modules and approved scope verified.                                                                                |

Give F20, F21, F22 and F25 priority over new layers. Original solo estimates from project start were 1–2 weeks for the foundation, 3–6 weeks for Earth, 1–2 months for ISS, 2–4 months for the demo, 6–12 months for most features and 12–24+ months for full scope. Reassess after v0.3.

## Shared rules

- **Navigation.** Unlock modules as they work. Support direct routes, module switching, return to menu and shared settings. Earth, Aviation, Maritime and Orbital reuse one globe. Preserve camera, selection and time where compatible. Moments and Director orchestrate existing views.
- **Time.** Keep one UTC instant and display the time zone. Each layer separately identifies LIVE (latest observation), REPLAY (recorded samples) or SIMULATION (computed values and predictions). Current ISS coordinates are SIMULATION. Mark static illustrations explicitly. Never invent future traffic positions.
- **Trust.** Expose source, units, measurement or model epoch, retrieval time, validity and uncertainty as applicable. Mark stale or unavailable layers. A failure in one source must leave the rest usable. See the [API draft and provider notes](docs/api.md).
- **Accuracy.** Keep calculations independent of WebGL. State frame, units and height reference at boundaries. Check numerical work with reproducible inputs, an independent reference and justified tolerances. Geometric visibility alone cannot establish real observing conditions.
- **Interface.** Use English, a dark cinematic scene and readable controls. Support desktop side panels and timeline, touch gestures and compact bottom panels, keyboard operation and reduced motion.
- **Performance.** Aim for 60 FPS on suitable desktops and 30–60 on suitable phones. Measure before adding workers. Adapt resolution, effect quality and object density with manual overrides. Stop inactive subscriptions and release unused scene resources.

## Scope limits

Keep the app local-first with a €0 hosting and data target. Deployment comes later. Do not silently drop a feature if a provider is unavailable. Continue independent work and request approval for scope changes.

Excluded unless scope changes:

- Live cloud cover, detailed terrain, buildings, borders, city and time-zone map layers.
- Cockpits, onboard satellite or ISS views, satellite coverage maps, What If Mode, Invisible Earth and Multiverse View.
- Cosmic Photographer, photo editing or artistic render exports, Discovery Passport, soundtracks, ambient audio, Ambient Display and live wallpaper.
- Favorites, event notifications, accounts, AI integrations, native apps, PWA, Raspberry Pi hosting and paid services.

## Release checks

- [ ] Every F01–F29 item is tested or has an explicitly approved and documented scope change. All eight routes work from the menu.
- [ ] A clean checkout starts with Docker Compose. README covers configuration, startup and all required credits.
- [ ] Reference calculations, failure handling, missing history and source labels pass. No secrets reach the client.
- [ ] Verify keyboard, touch, animation, quality settings and performance on real desktop, tablet and phone hardware.
- [ ] Check source licenses, redistribution and retention terms, and hosting quotas before publishing. Assess static hosting, API compute and continuous collection separately.
