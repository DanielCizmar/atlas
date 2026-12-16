# Orbital

[Plan](../../PLAN.md) · [Shared rules](../../PLAN.md#shared-rules) · [API draft](../api.md)

Route `/orbital`. Planned.

## F08 Satellite Tracking

Find and follow the ISS, then browse catalogued satellite groups.

**Inputs** — [F09](orbital.md#f09-orbital-mechanics) for each rendered position. Start with one shared orbital fixture.

- [ ] **v0.3** · Load ISS elements through the API and pass them to F09. Select the ISS on the existing globe and show epoch, source, age and SIMULATION.
- [ ] **v0.5** · Add Starlink, GPS, Galileo and other available groups. Filter by category and orbital class. Limit visible objects and labels by device capability.

**Verify** — Switch Earth → Orbital without creating a second canvas. Test a six-digit catalogue ID, an empty group and an expired element set. Selection must survive a refresh by ID.

## F09 Orbital Mechanics

Calculate position, speed, altitude, orbit arcs and surface tracks for a UTC instant.

**Inputs** — [F23](shared.md#f23-time-machine), GP elements in OMM JSON and satellite.js. TLE is a compatibility input.

- [ ] **v0.3** · Validate the epoch, ID and input units. Propagate with SGP4. Convert TEME to an Earth-fixed frame at the same instant, then to WGS84. Label the frame for speed and the altitude reference.
- [ ] **v0.3** · Sample an ISS orbit and project its ground track. Split at the antimeridian. Define a usable time window and surface propagation failures.
- [ ] **v0.5** · Batch group calculations, reuse samples and move work to a worker if profiling shows main-thread stalls.

**Verify** — Compare a fixed element set and UTC instant against an independent reference with documented tolerances. Test epoch boundaries, invalid records, unit conversions and a 180° crossing.

## F10 Space Debris

Inspect the catalogued subset of debris as an optional layer.

**Inputs** — [F08](orbital.md#f08-satellite-tracking), [F09](orbital.md#f09-orbital-mechanics) and debris classifications.

- [ ] **v0.5** · Keep debris off by default. Deduplicate catalogue IDs, distinguish debris visually and label coverage as partial.
- [ ] **v0.5** · Reuse orbit propagation, selection and filters. Apply a density limit and dispose of unused calculations on toggle.

**Verify** — Use overlapping catalogues and a missing classification. Toggling repeatedly preserves satellite selection and never duplicates objects.

## F11 Space Missions

Browse upcoming launches and inspect schedule changes.

**Inputs** — A separate launch schedule provider and [F23](shared.md#f23-time-machine) for time display.

- [ ] **v0.5** · Normalize mission ID, name, launch window, vehicle, site, status, source and update time. Retain tentative dates at their actual precision.
- [ ] **v0.5** · List scheduled launches chronologically and update the detail panel on postponement or cancellation.

**Verify** — Simulate a reschedule, cancellation and an unknown time. The same mission appears once. A schedule outage leaves orbit tracking available.
