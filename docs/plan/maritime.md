# Maritime

[Plan](../../PLAN.md) · [Shared rules](../../PLAN.md#shared-rules) · [API draft](../api.md)

Route `/maritime`. After 1.0. Free AIS coverage is regional, so start with one covered area.

## F07 Live Vessel Tracking

Explore AIS vessel positions and inspect a vessel's last report.

**Inputs** — [F23](shared.md#f23-time-machine) and an approved regional AIS feed.

- [ ] **Later** · Start with one covered region. Merge position reports and metadata by MMSI with separate timestamps. Preserve unknown values.
- [ ] **Later** · Display name, type, speed, course, heading when available, reported destination and last known position time. Show coverage boundaries and stale reports.

**Verify** — Use a stationary ship, missing heading and an interrupted feed. Older reports cannot move the vessel backwards in time. Leaving Maritime stops updates.
