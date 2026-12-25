# Director

[Plan](../../PLAN.md) · [Shared rules](../../PLAN.md#shared-rules) · [API draft](../api.md)

Route `/director`. One flight from Earth to the ISS.

## F22 Cinematic Director

Play a sequence selected from available objects and events, with minimal captions.

**Inputs** — [F25](shared.md#f25-reality-jump), [F23](shared.md#f23-time-machine) and an available target. Use [F20](moments.md#f20-atlas-moments) for event-driven sequences.

- [x] **v0.4** · Build one Earth → ISS sequence from reusable camera actions. Provide play and stop. Return control immediately on manual input. _The flight goes from the day side over the edge of night to the ISS and once along its side, at the shown time. Without a position or a model of the ISS it shows only Earth._
- [ ] **v0.6** · Choose shots based on time and available events. Support cross-scene cuts, for example sunrise → ISS → Moon → a planet in Sky. Skip absent targets and label simulated content.

**Verify** — Interrupt in every shot, remove a target and try reduced motion. Check that playback releases camera control, timers and subscriptions.
