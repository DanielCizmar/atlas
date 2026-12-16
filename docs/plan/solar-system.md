# Solar System

[Plan](../../PLAN.md) · [Shared rules](../../PLAN.md#shared-rules) · [API draft](../api.md)

Route `/solar-system`. Planned.

## F15 Realistic Moon

Show the Moon's apparent location, distance, phase and illumination.

**Inputs** — [F23](shared.md#f23-time-machine), [F13](sky.md#f13-sky-mode) for the observer and Astronomy Engine.

- [ ] **v0.4** · Compute the observer-relative direction, distance, angular radius and phase at UTC. Expose the values to Moments independently of rendering.
- [ ] **v0.5** · Apply a credited lunar texture, orient the illuminated side toward the Sun and display phase and distance with units.

**Verify** — Compare a new Moon, quarter and full Moon to independent references. Changing the observer affects the apparent position consistently across Sky and Moments.

## F16 Planetary Positions

Compute planetary positions for the selected time.

**Inputs** — [F23](shared.md#f23-time-machine), Astronomy Engine and [F13](sky.md#f13-sky-mode) for local projections.

- [ ] **v0.5** · Compute planet vectors with explicit origin, frame, units and supported dates. Provide separate heliocentric and apparent observer views.
- [ ] **v0.5** · Share results between Sky, Solar System and event searches. Cancel outdated work on a clock jump.

**Verify** — Compare inner and outer planets at fixed epochs with independent ephemerides in the same frame. Reject unsupported dates and verify pause and resume.

## F17 Solar System Explorer

Travel between planets and compare true and illustrative scales.

**Inputs** — [F15](solar-system.md#f15-realistic-moon), [F16](solar-system.md#f16-planetary-positions) and the camera controls introduced in [F25](shared.md#f25-reality-jump).

- [ ] **v0.5** · Render bodies, orbital paths, credited surface textures and physical properties. Keep coordinates relative to a suitable local origin near each target.
- [ ] **v0.5** · Provide interruptible travel and a clearly labeled scale switch. Keep rendering scale separate from physical state.

**Verify** — Travel from the Moon to a distant planet and back. Check clipping and precision near surfaces. Changing scale cannot change a distance, orbital period or event time.
