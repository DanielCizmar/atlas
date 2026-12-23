# Earth

[Plan](../../PLAN.md) · [Shared rules](../../PLAN.md#shared-rules) · [API draft](../api.md)

Route `/earth`. The viewer already exists.

## F01 Realistic Earth

Improve the existing globe without changing the menu framing or interrupting navigation.

**Inputs** — Existing `scenes/globe` and `features/earth`.

- [x] **v0.1** · One Cesium canvas, local day/night/cloud textures, density-aware rendering, drag, zoom, reset and a camera readout are in place.
- [x] **v0.2** · Tune atmospheric scattering, ocean color and glints. Use a water mask so highlights stay off land. Expose lower-cost resolution and effect settings.
- [x] **v0.2** · Name and outline the country under the pointer, or under a tap on touch screens. Small countries react from nearby. Names and outlines turn off separately. A permanent border layer and cities stay out of scope.

**Verify** — Compare the same coastal view at two quality levels. Check the first visible frame, missing detail maps, missing country names, repeated menu returns and camera responsiveness on desktop and a physical phone.

## F30 Famous places

Mark famous landmarks on the globe and fly to them, with a short sourced text about each. Added at the user's request during v0.3.

**Inputs** — [F01](earth.md#f01-realistic-earth) and the surface tiles of the [station view](orbital.md#f08-satellite-tracking).

- [x] **v0.3** · Part 1: icons for 17 places, a list by name, the flight down and back, a text with its source, a shareable address and a shortcut to daylight.
- [x] **v0.3** · Part 2: a photo of each place with its author and licence, loaded when the place opens.
- [x] **v0.3** · Part 3: enlarged, detailed 3D models of twelve landmarks. Scans of the real places are used where a free one exists. The four natural sites and Machu Picchu keep their icon.

**Verify** — Open a place from its icon, the list and a direct link. Check a place at night, overlapping icons in Europe, dragging that starts on an icon and the text on small screens.

## F02 Day & Night

Show the sunlit hemisphere for the selected time in the Earth viewer.

**Inputs** — [F01](earth.md#f01-realistic-earth), [F23](shared.md#f23-time-machine) and an independently checked solar position.

- [x] **v0.2** · Compute an Earth-fixed Sun direction from UTC in `domain/astronomy`. Update the globe shader on clock changes. Keep the menu's fixed lighting independent.
- [x] **v0.2** · Blend daylight, twilight and city lights across the moving terminator. Interpolate through the entrance and return transitions.

**Verify** — Check the subsolar point at an equinox and both solstices against reference data. Pausing freezes the terminator. A 12-hour jump changes the lit hemisphere.

## F03 Global Weather

Toggle weather fields with a legend, units and a valid time.

After 1.0.

**Inputs** — [F23](shared.md#f23-time-machine) and [Open-Meteo](../api.md#provider-candidates) forecasts.

- [ ] **Later** · Start with a temperature grid. A scheduled job fetches a coarse global grid a few times a day, normalizes coordinates and missing values and publishes it as a static snapshot with model, issue and valid times. Request regional detail from the browser only within the free call limits.
- [ ] **Later** · Animate wind from 10 m speed and direction converted to eastward and northward components. Add precipitation and cloud layers where available. Label every field as model output and credit Open-Meteo.

**Verify** — Use a constant wind fixture to check direction and wrap at 180°. Missing cells stay empty. Switching layers cancels old requests and particle work. An expired forecast shows its age and an exhausted call limit leaves the last snapshot usable.

## F04 Aurora

Show where aurora is forecast and when the forecast applies. After 1.0.

**Inputs** — [F23](shared.md#f23-time-machine) and a NOAA OVATION snapshot.

- [ ] **Later** · Validate a forecast grid, normalize longitude and map intensities to a legend. Show the source, issue time and validity window.
- [ ] **Later** · Render the supported polar regions. Hide the layer outside its time coverage and distinguish a forecast from a confirmed sighting.

**Verify** — Check both hemispheres, the longitude seam and a delayed response. No coverage must remain distinguishable from low activity.
