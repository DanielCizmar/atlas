# Moments

[Plan](../../PLAN.md) · [Shared rules](../../PLAN.md#shared-rules) · [API draft](../api.md)

Route `/moments`. Planned.

## F18 Eclipse Simulator

Inspect solar and lunar eclipse timing, shadows and visibility regions.

**Inputs** — [F02](earth.md#f02-day--night), [F13](sky.md#f13-sky-mode), [F15](solar-system.md#f15-realistic-moon) and [F23](shared.md#f23-time-machine).

- [ ] **v0.8** · Compute local contact times, maximum, eclipse type and horizon status. Drive playback from the shared clock.
- [ ] **v0.8** · Render the Moon's shadow on Earth for solar eclipses and Earth's shadow on the Moon for lunar eclipses. Map geometric visibility for each.

**Verify** — Compare published contacts and shadow extent for known events. Check sites inside and outside the footprint and a lunar eclipse below the local horizon.

## F19 Astronomical Calendar

Browse events for a date range and open one at its predicted time.

**Inputs** — [F15](solar-system.md#f15-realistic-moon) and [F20](moments.md#f20-atlas-moments) pass search initially. [F16](solar-system.md#f16-planetary-positions) and [F18](moments.md#f18-eclipse-simulator) extend the calendar.

- [ ] **v0.4** · List full Moons and predicted ISS passes for the observer. Store UTC, display the selected time zone and hand the chosen time to F23.
- [ ] **v0.8** · Merge conjunctions, eclipses and a credited meteor shower catalogue. Deduplicate by event identity and retain uncertain intervals.

**Verify** — Check midnight and daylight-saving boundaries, overlapping ranges and missing data. Opening an entry restores the correct instant and location.

## F20 Atlas Moments

Predict a notable event, show where to look and replay the predicted geometry.

**Inputs** — [F09](orbital.md#f09-orbital-mechanics), [F13](sky.md#f13-sky-mode), [F15](solar-system.md#f15-realistic-moon) and [F23](shared.md#f23-time-machine). [F19](moments.md#f19-astronomical-calendar) consumes these results.

- [ ] **v0.4** · Search a bounded time range for ISS passes above the observer's horizon. Return rise, culmination, set, direction, duration and input epoch. Open a pass in the scene.
- [ ] **v0.4** · Rank candidates by minimum apparent separation from the Moon. Mark the uncertainty and distinguish an ordinary close approach from a possible transit.
- [ ] **v0.8** · Refine the minimum and disk crossings using the same topocentric frame and angular radii. Search nearby observing locations within a bounded area. Recompute with fresh elements before observation.

**Verify** — Use a missed disk, grazing approach, crossing and empty range. Compare timing to a reference with matching elements. A changed epoch prompts recalculation. Playback remains SIMULATION.

## F21 Reverse Photography

Find when and where the Moon aligns with a target selected by the user.

**Inputs** — [F13](sky.md#f13-sky-mode), [F15](solar-system.md#f15-realistic-moon) and [F23](shared.md#f23-time-machine). Use the same angle conventions as [F20](moments.md#f20-atlas-moments).

- [ ] **v0.4** · Accept observer and target coordinates, both heights, a time range and angular tolerance. At one fixed site, minimize the difference between the target sightline and the apparent Moon direction.
- [ ] **v0.8** · Extend to a bounded radius. Refine promising sites, support cancellation and rank by angular error. Show location, time, direction, uncertainty and a preview.

**Verify** — Recover a known alignment and test an impossible request and coincident points. Disclose that terrain, obstacles, weather and public access are unverified.
