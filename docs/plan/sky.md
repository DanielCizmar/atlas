# Sky

[Plan](../../PLAN.md) · [Shared rules](../../PLAN.md#shared-rules) · [API draft](../api.md)

Route `/sky`. Planned.

## F12 Stars & Constellations

Identify stars and constellation patterns in a local sky view.

**Inputs** — [F13](sky.md#f13-sky-mode) observer frame and a licensed star catalogue with constellation line data.

- [ ] **v0.5** · Load a compact bright-star subset with IDs, reference epoch, positions, apparent magnitudes and names. Project it for the observer and UTC.
- [ ] **v0.5** · Add magnitude-based brightness, optional lines and labels. Cull below-horizon objects and overlapping labels.

**Verify** — Compare known star positions from both hemispheres at fixed times. A missing star skips only its affected line segments.

## F13 Sky Mode

Set an observer anywhere on Earth and look around the sky at a chosen time.

**Inputs** — [F23](shared.md#f23-time-machine) and coordinate transforms in `domain/coordinates`.

- [ ] **v0.4** · Accept manual WGS84 latitude, longitude and height with a stated reference. Compute local azimuth and elevation for other modules.
- [ ] **v0.5** · Build the interactive sky view with manual pan and zoom. Offer opt-in location and orientation on supported secure contexts. Stop sensor listeners on exit.

**Verify** — Check cardinal directions, high latitudes and an observer change at fixed UTC. Refused permissions and insecure mobile origins retain manual controls.

## F14 Above Me

List objects over the observer and explain which might be observable.

**Inputs** — [F13](sky.md#f13-sky-mode), [F08](orbital.md#f08-satellite-tracking), [F15](solar-system.md#f15-realistic-moon) and [F16](solar-system.md#f16-planetary-positions). Add [F05](aviation.md#f05-live-aircraft-tracking) independently when available.

- [ ] **v0.5** · Compute topocentric directions at the same instant for satellites, the Moon, planets and supported sky objects. Separate geometric elevation from likely visibility using daylight, illumination and available brightness.
- [ ] **v0.6** · Include aircraft with sufficiently recent positions. Selecting a result opens its module and preserves compatible time and observer state.

**Verify** — Test horizon crossings, an unlit satellite, daylight and a missing aircraft feed. Missing brightness or weather data cannot imply guaranteed naked-eye visibility.
