# Shared tools

[Plan](../../PLAN.md) · [Shared rules](../../PLAN.md#shared-rules) · [API draft](../api.md)

Applies across modules.

## F23 Time Machine

Control one instant across all compatible scenes and data layers.

**Inputs** — Existing UTC header and globe. Implement this first in v0.2.

- [x] **v0.2** · Create a pure clock in `domain/time` with an injectable time source, UTC anchor, playback rate, pause, seek and return to now. Use elapsed time rather than frame counts.
- [x] **v0.2** · Connect controls and the displayed time to the same clock. Expose a clear time zone. Freeze incoming positions while paused. Hide live layers on seek unless valid alternatives exist. _No position or live layer exists yet. Apply both rules when F08 adds the first one._

**Verify** — With a fake clock, test pause during an update, acceleration, midnight, manual edits and return to now. Changing modules must preserve the selected instant.

## F25 Reality Jump

Move smoothly between external viewpoints while keeping the user in control.

**Inputs** — Existing globe camera and [F09](orbital.md#f09-orbital-mechanics) for the first moving target.

- [x] **v0.3** · Generalize the current menu transition into a cancellable flight to the ISS. Reuse the globe and time, resolve the moving endpoint and return manual controls on interruption. _The camera then follows the ISS from above until the user drags the globe. Zooming keeps following. Above 1 minute per second following pauses, because Earth would spin past._
- [ ] **v0.5** · Expose reusable external follow and transition actions for satellite groups and Sky targets. Aircraft follow comes after 1.0.
- [ ] **v0.6** · Coordinate transitions across scenes and scales. Fall back to an immediate cut for reduced motion or a safe view when a target disappears.

**Verify** — Test rapid changes of target, manual input, browser Back, reduced motion and loss of data. No second canvas for Earth-based modules or lingering camera lock.

## F26 Universal Search

Find an object or place and open it in the appropriate module. After 1.0.

**Inputs** — Stable typed object IDs and routes for each available module.

- [ ] **Later** · Search loaded names and identifiers for satellites, astronomical objects and, once available, aircraft and vessels. Group ambiguous matches by kind.
- [ ] **Later** · Add licensed place search and supported remote catalogues. Debounce input, cancel old requests and hand the selected object to its module.

**Verify** — Check duplicate names, keyboard selection, an expired aircraft, empty results and out-of-order responses. Local results survive a remote failure.

## F29 Scene Sharing

Open a scene from a versioned URL without an account.

**Inputs** — [F23](shared.md#f23-time-machine) and serializable camera state. Add identifiers as modules become available.

- [x] **v0.2** · Encode route, schema version, camera position and orientation, active layers and either a fixed UTC instant or now. Validate and bound all fields before applying them.
      Done for Earth: camera orientation is fixed while tilt is disabled and no layers exist yet, so v1 stores neither. Add both to the schema when they appear.
- [x] **v0.4** · Include the selected event or object and relevant settings. Share precise observer coordinates only on explicit opt-in. Warn when new elements change an old prediction. _An opened pass or event can be shared. The place is ticked for each link, and the time zone stays the reader’s own. Orbital data reach a week from their epoch, so an older pass explains that it cannot be calculated._
- [ ] **v0.6** · Round-trip all 1.0 modules. Handle old versions, missing history and unavailable objects by restoring the safe subset and explaining omissions.

**Verify** — Open a link in a fresh tab. Confirm fixed time, camera and layer settings match, while now advances. Test malformed links and confirm sensitive coordinates and credentials are absent by default.
