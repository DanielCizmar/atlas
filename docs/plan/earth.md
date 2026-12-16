# Earth

[Plan](../../PLAN.md) · [Shared rules](../../PLAN.md#shared-rules) · [API draft](../api.md)

Route `/earth`. The viewer already exists.

## F01 Realistic Earth

Improve the existing globe without changing the menu framing or interrupting navigation.

**Inputs** — Existing `scenes/globe` and `features/earth`.

- [x] **v0.1** · One Cesium canvas, local day/night/cloud textures, density-aware rendering, drag, zoom, reset and a camera readout are in place.
- [ ] **v0.2** · Tune atmospheric scattering, ocean color and glints. Use a water mask so highlights stay off land. Expose lower-cost resolution and effect settings.

**Verify** — Compare the same coastal view at two quality levels. Check the first visible frame, missing detail maps, repeated menu returns and camera responsiveness on desktop and a physical phone.

## F02 Day & Night

Show the sunlit hemisphere for the selected time in the Earth viewer.

**Inputs** — [F01](earth.md#f01-realistic-earth), [F23](shared.md#f23-time-machine) and an independently checked solar position.

- [ ] **v0.2** · Compute an Earth-fixed Sun direction from UTC in `domain/astronomy`. Update the globe shader on clock changes. Keep the menu's fixed lighting independent.
- [ ] **v0.2** · Blend daylight, twilight and city lights across the moving terminator. Interpolate through the entrance and return transitions.

**Verify** — Check the subsolar point at an equinox and both solstices against reference data. Pausing freezes the terminator. A 12-hour jump changes the lit hemisphere.

## F03 Global Weather

Toggle weather fields with a legend, units and a valid time.

**Inputs** — [F23](shared.md#f23-time-machine), the weather API and a licensed gridded source.

- [ ] **v0.7** · Start with a temperature grid. Normalize coordinates and missing values server-side. Fetch only the requested field, time and resolution.
- [ ] **v0.7** · Animate wind from eastward and northward components. Add precipitation and storm layers where available. Label model output and observations separately.

**Verify** — Use a constant wind fixture to check direction and wrap at 180°. Missing cells stay empty. Switching layers cancels old requests and particle work. An expired forecast shows its age.

## F04 Aurora

Show where aurora is forecast and when the forecast applies.

**Inputs** — [F23](shared.md#f23-time-machine) and the aurora API.

- [ ] **v0.7** · Validate a forecast grid, normalize longitude and map intensities to a legend. Show the source, issue time and validity window.
- [ ] **v0.7** · Render the supported polar regions. Hide the layer outside its time coverage and distinguish a forecast from a confirmed sighting.

**Verify** — Check both hemispheres, the longitude seam and a delayed response. No coverage must remain distinguishable from low activity.
