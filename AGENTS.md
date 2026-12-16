# Working on ATLAS

## Git permissions

- Never commit or push without the user's explicit permission for that action and the current changes. Permission to commit does not include permission to push.
- Approval of the work or permission from an earlier task does not count. By default, leave changes uncommitted and summarize them for review.

## Development

- Start with [PLAN.md](PLAN.md). Read the current milestone, shared rules and the relevant feature entry. Follow [architecture notes](docs/architecture.md) and treat [API names](docs/api.md) as proposals.
- Work on one milestone at a time. Update the relevant checklist only after verification. Record unresolved blockers without silently changing scope.
- Use Node.js 24 and the pnpm version pinned in `package.json`. Keep one lockfile. Add dependencies to the workspace that uses them.
- Keep UI in React, camera and rendering in `scenes/`, and testable calculations in `domain/`. Reuse the globe when switching Earth-based modules.
- Use UTC and explicit units. Label measured, recorded and calculated values separately. Never expose provider secrets in browser code.
- Run `pnpm check` before handoff. For navigation or rendering changes also run `pnpm test:e2e`. Report anything you could not verify.
- Keep changes focused. Update documentation when commands, architecture or behavior change. Avoid empty modules and speculative abstractions.

## UI and UX

- Before changing the interface, identify and use the available frontend, design and accessibility skills that apply to the task.
- Keep the 3D scene in focus. Follow ATLAS's typography, spacing and visual hierarchy. Avoid generic AI-generated layouts, repetitive cards, decorative badges and filler copy.
- Give each interaction a clear purpose. Use motion to guide attention, respect reduced motion and support keyboard navigation.
- Inspect the result in a browser on desktop and mobile layouts. Test the main interaction and fix visual or usability issues before handoff.
