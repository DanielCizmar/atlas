# Moments

[Plan](../../PLAN.md) · [Shared rules](../../PLAN.md#shared-rules) · [API draft](../api.md)

Route `/orbital/moments`, part of Orbital. A calendar of events in the sky and of ISS passes over the user's place.

## F18 Eclipse Simulator

Inspect solar and lunar eclipse timing, shadows and visibility regions. After 1.0.

**Inputs** — [F02](earth.md#f02-day--night), [F13](sky.md#f13-sky-mode), [F15](solar-system.md#f15-moon--planets) and [F23](shared.md#f23-time-machine).

- [ ] **Later** · Compute local contact times, maximum, eclipse type and horizon status. Drive playback from the shared clock.
- [ ] **Later** · Render the Moon's shadow on Earth for solar eclipses and Earth's shadow on the Moon for lunar eclipses. Map geometric visibility for each.

**Verify** — Compare published contacts and shadow extent for known events. Check sites inside and outside the footprint and a lunar eclipse below the local horizon.

## F19 Astronomical Calendar

Browse events for a date range and open one at its predicted time.

**Inputs** — [F15](solar-system.md#f15-moon--planets) and [F20](moments.md#f20-atlas-moments) pass search. [F18](moments.md#f18-eclipse-simulator) extends the calendar after 1.0.

- [x] **v0.4** · List full Moons and predicted ISS passes for the observer. Store UTC, display the selected time zone and hand the chosen time to F23. _The range starts at the shown time and covers a week, a month or a year. Events in the sky need neither a place nor orbital data. The clock and the times on the globe stay in UTC._
- [x] **v0.4** · Add eclipses, conjunctions, planets at their best, equinoxes and a credited meteor shower list, brought forward because a year of full Moons looked empty. Say what can be seen from the user's place. _A lunar eclipse replaces its full Moon._
- [ ] **Later** · Retain uncertain intervals and add contact times of eclipses with [F18](moments.md#f18-eclipse-simulator).

**Verify** — Check midnight and daylight-saving boundaries, overlapping ranges and missing data. Opening an entry restores the correct instant and location.

## F20 Atlas Moments

Predict a notable event, show where to look and replay the predicted geometry.

**Inputs** — [F09](orbital.md#f09-orbital-mechanics), [F13](sky.md#f13-sky-mode), [F15](solar-system.md#f15-moon--planets) and [F23](shared.md#f23-time-machine). [F19](moments.md#f19-astronomical-calendar) consumes these results.

- [x] **v0.4** · Search a bounded time range for ISS passes above the observer's horizon. Return rise, culmination, set, direction, duration and input epoch. Open a pass in the scene. _The list is cut to the week around the epoch. Opening a pass shows it on the globe and in a sky chart, and it can be replayed. New elements recalculate an open pass and say so._
- [x] **v0.4** · Rank candidates by minimum apparent separation from the Moon. Mark the uncertainty and distinguish an ordinary close approach from a possible transit. _The uncertainty comes from one comparison with NASA's trajectory. A reboost after the epoch exceeds it._
- [x] **v0.4** · Say when the ISS can be seen with the naked eye: in sunlight, above a dark place and at least 10° high. List only such passes and those near the Moon by default.
- [ ] **v0.6** · Refine the minimum and disk crossings using the same topocentric frame and angular radii. Search nearby observing locations within a bounded area. Recompute with fresh elements before observation.

**Verify** — Use a missed disk, grazing approach, crossing and empty range. Compare timing to a reference with matching elements. A changed epoch prompts recalculation. Playback remains SIMULATION.

## F21 Reverse Photography

Find when and where the Moon aligns with a target selected by the user. After 1.0.

**Inputs** — [F13](sky.md#f13-sky-mode), [F15](solar-system.md#f15-moon--planets) and [F23](shared.md#f23-time-machine). Use the same angle conventions as [F20](moments.md#f20-atlas-moments).

- [ ] **Later** · Accept observer and target coordinates, both heights, a time range and angular tolerance. At one fixed site, minimize the difference between the target sightline and the apparent Moon direction.
- [ ] **Later** · Extend to a bounded radius. Refine promising sites, support cancellation and rank by angular error. Show location, time, direction, uncertainty and a preview.

**Verify** — Recover a known alignment and test an impossible request and coincident points. Disclose that terrain, obstacles, weather and public access are unverified.
