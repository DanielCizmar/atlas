# Aviation

[Plan](../../PLAN.md) · [Shared rules](../../PLAN.md#shared-rules) · [API draft](../api.md)

Route `/aviation`. After 1.0.

## F05 Live Aircraft Tracking

Follow available aircraft in one selected region on the shared globe.

**Inputs** — [F23](shared.md#f23-time-machine), [F25](shared.md#f25-reality-jump) follow controls and an approved ADS-B feed. Prefer direct browser requests where the provider allows them, so each visitor uses their own quota.

- [ ] **Later** · Query the active bounds. Normalize aircraft ID, position, altitude reference, speed, track and measurement time.
- [ ] **Later** · Filter and select aircraft. Interpolate timestamped samples, limit and label extrapolation, then stop on stale data. Offer an external tracking camera.

**Verify** — Feed duplicate and out-of-order samples, a 359° to 1° turn, a gap and a rate limit. Check pause, manual camera takeover, stale labels and cancellation when leaving Aviation.

## F06 Aircraft Inspector

Inspect the selected aircraft and its recorded path.

**Inputs** — [F05](aviation.md#f05-live-aircraft-tracking) and optional licensed metadata. Persisted tracks are out of scope.

- [ ] **Later** · Show identifier, callsign, type, airline, departure, arrival and last observation when known. Distinguish an aircraft ID from a specific flight.
- [ ] **Later** · Draw the available session track with gaps and a time range. Clear the previous selection immediately and discard late responses.

**Verify** — Switch rapidly between two aircraft. Confirm no stale fields leak across selections. Missing airports stay unknown even when a heading is available.
