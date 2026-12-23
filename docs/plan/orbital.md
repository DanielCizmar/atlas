# Orbital

[Plan](../../PLAN.md) · [Shared rules](../../PLAN.md#shared-rules) · [API draft](../api.md)

Routes `/orbital`, which shows the ISS above Earth, and `/orbital/iss`, which shows the station up close.

## F08 Satellite Tracking

Find and follow the ISS, then browse catalogued satellite groups and debris.

**Inputs** — [F09](orbital.md#f09-orbital-mechanics) for each rendered position. Start with one shared orbital fixture.

- [x] **v0.3** · Load ISS elements from the [scheduled snapshot](../api.md#static-data-snapshots) and pass them to F09. Select the ISS on the existing globe and show epoch, source, age and SIMULATION.
- [x] **v0.3** · Open the ISS from its marker. Fly to a 3D model in its flight orientation above the real position, lit by the Sun and darkened in Earth's shadow. Offer sourced facts and named parts. _Added on request on 23 December 2026. Visiting spacecraft and the real angles of the solar arrays are left out and labelled._
- [x] **v0.3** · Stream sharper NASA imagery of the surface, daily clouds and city lights while the station is in view. Wait briefly for it before the flight. Keep the local maps when tiles fail. _Added on request on 23 December 2026. Checked in desktop Chrome and phone emulation, not on a physical phone._
- [ ] **v0.5** · Add Starlink, GPS, Galileo and other available groups. Filter by category and orbital class. Limit visible objects and labels by device capability.
- [ ] **v0.5** · Add the catalogued debris subset as a group that is off by default. Deduplicate catalogue IDs, distinguish debris visually and label coverage as partial.

**Verify** — Switch Earth → Orbital without creating a second canvas. Test a six-digit catalogue ID, an empty group, an expired element set, overlapping catalogues and a missing classification. Selection must survive a refresh by ID and repeated debris toggles, which never duplicate objects.

## F09 Orbital Mechanics

Calculate position, speed, altitude, orbit arcs and surface tracks for a UTC instant.

**Inputs** — [F23](shared.md#f23-time-machine), GP elements in OMM JSON and satellite.js. TLE is a compatibility input.

- [x] **v0.3** · Validate the epoch, ID and input units. Propagate with SGP4. Convert TEME to an Earth-fixed frame at the same instant, then to WGS84. Label the frame for speed and the altitude reference.
- [x] **v0.3** · Sample an ISS orbit and project its ground track. Split at the antimeridian. Define a usable time window and surface propagation failures. _The window is seven days either side of the epoch. Outside it, or when SGP4 fails, Orbital hides the station and says why. Beyond three days it warns about accuracy._
- [ ] **v0.5** · Batch group calculations, reuse samples and move work to a worker if profiling shows main-thread stalls.

**Verify** — Compare a fixed element set and UTC instant against an independent reference with documented tolerances. Test epoch boundaries, invalid records, unit conversions and a 180° crossing.

## F11 Space Missions

Browse upcoming launches and inspect schedule changes. After 1.0.

**Inputs** — A separate launch schedule provider and [F23](shared.md#f23-time-machine) for time display.

- [ ] **Later** · Normalize mission ID, name, launch window, vehicle, site, status, source and update time. Retain tentative dates at their actual precision.
- [ ] **Later** · List scheduled launches chronologically and update the detail panel on postponement or cancellation.

**Verify** — Simulate a reschedule, cancellation and an unknown time. The same mission appears once. A schedule outage leaves orbit tracking available.
