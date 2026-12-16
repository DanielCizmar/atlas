# Working on ATLAS

- Read [the specification](ATLAS_SPECIFICATION.md) and [architecture notes](docs/architecture.md) before changing scope. Work on one milestone at a time.
- Use Node.js 24 and the pnpm version pinned in `package.json`. Keep one lockfile. Add dependencies to the workspace that uses them.
- Keep UI in React, camera and rendering in `scenes/`, and testable calculations in `domain/`. Reuse the globe when switching Earth-based modules.
- Use UTC and explicit units. Label measured, recorded and calculated values separately. Never expose provider secrets in browser code.
- Keep the interface responsive and keyboard accessible. Check desktop and mobile layouts when changing the UI.
- Run `pnpm check` before handoff. For navigation or rendering changes also run `pnpm test:e2e`. Report anything you could not verify.
- Keep changes focused. Update documentation when commands, architecture or behavior change. Avoid empty modules and speculative abstractions.
