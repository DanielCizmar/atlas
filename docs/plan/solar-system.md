# Solar System

[Plan](../../PLAN.md) · [Shared rules](../../PLAN.md#shared-rules) · [API draft](../api.md)

Route `/solar-system` after 1.0. F15 ships earlier as calculations and rendering for Sky and Moments.

## F15 Moon & Planets

Compute the Moon's and planets' positions, distance, phase and illumination for the selected time. F16 Planetary Positions merged into this feature.

**Inputs** — [F23](shared.md#f23-time-machine), [F13](sky.md#f13-sky-mode) for the observer and Astronomy Engine.

- [x] **v0.4** · Compute the Moon's observer-relative direction, distance, angular radius and phase at UTC. Expose the values to Moments independently of rendering. _`moonAt` in `domain/astronomy` gives them for 1900–2100. Moments uses them for passes near the Moon._
- [ ] **v0.5** · Compute planet vectors with explicit origin, frame, units and supported dates. Provide separate heliocentric and apparent observer views. Share results between Sky and event searches and cancel outdated work on a clock jump.
- [ ] **v0.5** · Render the Moon and planets in Sky. Apply a credited lunar texture, orient the illuminated side toward the Sun and display phase and distance with units.

**Verify** — Compare a new Moon, quarter and full Moon, and inner and outer planets at fixed epochs, to independent references in the same frame. Changing the observer affects apparent positions consistently across Sky and Moments. Reject unsupported dates and verify pause and resume.

## F17 Solar System Explorer

Travel between planets and compare true and illustrative scales. After 1.0.

**Inputs** — [F15](solar-system.md#f15-moon--planets) and the camera controls introduced in [F25](shared.md#f25-reality-jump).

- [ ] **Later** · Render bodies, orbital paths, credited surface textures and physical properties in the Three.js scene. Keep coordinates relative to a suitable local origin near each target.
- [ ] **Later** · Provide interruptible travel and a clearly labeled scale switch. Keep rendering scale separate from physical state.

**Verify** — Travel from the Moon to a distant planet and back. Check clipping and precision near surfaces. Changing scale cannot change a distance, orbital period or event time.
