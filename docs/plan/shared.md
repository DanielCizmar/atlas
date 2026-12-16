# Shared tools

[Plan](../../PLAN.md) · [Shared rules](../../PLAN.md#shared-rules) · [API draft](../api.md)

Applies across modules.

## F23 Time Machine

Control one instant across all compatible scenes and data layers.

**Inputs** — Existing UTC header and globe. Implement this first in v0.2.

- [ ] **v0.2** · Create a pure clock in `domain/time` with an injectable time source, UTC anchor, playback rate, pause, seek and return to now. Use elapsed time rather than frame counts.
- [ ] **v0.2** · Connect controls and the displayed time to the same clock. Expose a clear time zone. Freeze incoming positions while paused. Hide live layers on seek unless valid alternatives exist.

**Verify** — With a fake clock, test pause during an update, acceleration, midnight, manual edits and return to now. Changing modules must preserve the selected instant.

## F24 Historical Replay

Replay recorded tracks only where stored samples exist.

**Inputs** — [F23](shared.md#f23-time-machine), [F05](aviation.md#f05-live-aircraft-tracking) or [F07](maritime.md#f07-live-vessel-tracking) and explicit retention rights for that source.

- [ ] **v0.6** · When permitted, collect one region in a persistent SQLite volume. Index by source, object and observation time. Deduplicate and enforce age and size limits.
- [ ] **v0.9** · Expose available intervals before fetching samples. Scrub or play the track with REPLAY labels. Show gaps and explain missing periods.

**Verify** — Restart the service, expire old rows and simulate a stopped collector. No interpolation across an outage or invented position outside coverage. A prohibited source must never reach storage.

## F25 Reality Jump

Move smoothly between external viewpoints while keeping the user in control.

**Inputs** — Existing globe camera and [F09](orbital.md#f09-orbital-mechanics) for the first moving target.

- [ ] **v0.3** · Generalize the current menu transition into a cancellable flight to the ISS. Reuse the globe and time, resolve the moving endpoint and return manual controls on interruption.
- [ ] **v0.5** · Expose reusable external follow and transition actions for Solar System, then aircraft in v0.6.
- [ ] **v0.8** · Coordinate transitions across scenes and scales. Fall back to an immediate cut for reduced motion or a safe view when a target disappears.

**Verify** — Test rapid changes of target, manual input, browser Back, reduced motion and loss of data. No second canvas for Earth-based modules or lingering camera lock.

## F26 Universal Search

Find an object or place and open it in the appropriate module.

**Inputs** — Stable typed object IDs and routes for each available module.

- [ ] **v0.9** · Search loaded names and identifiers for aircraft, vessels, satellites and astronomical objects. Group ambiguous matches by kind.
- [ ] **v0.9** · Add licensed place search and supported remote catalogues. Debounce input, cancel old requests and hand the selected object to its module.

**Verify** — Check duplicate names, keyboard selection, an expired aircraft, empty results and out-of-order responses. Local results survive a remote failure.

## F27 Measurement Tools

Measure coordinates, heights, speeds and distances between selected points or objects.

**Inputs** — [F23](shared.md#f23-time-machine), WGS84 transforms and a shared selection model.

- [ ] **v0.9** · Pick endpoints and compute ellipsoid surface distance separately from the straight 3D chord. Show measurement mode, units, height datum and timestamp.
- [ ] **v0.9** · Expose coordinates, altitude and compatible object speeds. Update on time changes and suppress values whose required inputs are absent.

**Verify** — Compare known endpoints, coincident points, different altitudes and an antimeridian crossing. Changing display units preserves the physical result.

## F28 Object Comparison

Compare sizes, speeds and distances across object types.

**Inputs** — [F27](shared.md#f27-measurement-tools) unit conversions and object metadata.

- [ ] **v0.9** · Normalize compatible quantities to common units, frame, time and distance origin. Flag incompatible or missing values.
- [ ] **v0.9** · Render side-by-side numbers and proportional graphics. Label any exaggeration and keep it independent of F17's scene scale.

**Verify** — Check equal objects, mixed units, zero values and a planet versus a satellite. No invalid ratio or silent comparison of different reference frames.

## F29 Scene Sharing

Open a scene from a versioned URL without an account.

**Inputs** — [F23](shared.md#f23-time-machine) and serializable camera state. Add identifiers as modules become available.

- [ ] **v0.2** · Encode route, schema version, camera position and orientation, active layers and either a fixed UTC instant or now. Validate and bound all fields before applying them.
- [ ] **v0.4** · Include the selected event or object and relevant settings. Share precise observer coordinates only on explicit opt-in. Warn when new elements change an old prediction.
- [ ] **v0.9** · Round-trip all supported modules. Handle old versions, missing history and unavailable objects by restoring the safe subset and explaining omissions.

**Verify** — Open a link in a fresh tab. Confirm fixed time, camera and layer settings match, while now advances. Test malformed links and confirm sensitive coordinates and credentials are absent by default.
