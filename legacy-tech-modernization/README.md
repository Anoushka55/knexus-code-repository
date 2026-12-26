# Legacy Tech Modernization

Assess legacy systems across the estate and generate a prioritised modernisation roadmap — replatform, refactor, or retire — with effort and risk scored for each path.

| Field | Value |
|---|---|
| Catalogue id | `legacy-tech-modernization` |
| Category | IT, Operations |
| Scope | Process |
| Autonomy | Guided |
| Access link in the platform | `/agents/legacy-tech-modernization/console` |
| Console route | `/agents/legacy-tech-modernization/console` |

## Capabilities (from the catalogue)

- Automated legacy system discovery and inventory scoring
- Modernisation roadmap sequencing (replatform, refactor, retire)
- Technical debt and risk quantification
- Effort and cost estimation per modernisation path
- Dependency mapping across legacy and target-state systems

## Sub-agents (from the catalogue)

- **Inventory Scanner** — Discovers and catalogues legacy systems, versions, and dependencies across the estate.
- **Modernisation Sequencer** — Scores and sequences systems into a phased replatform/refactor/retire roadmap.
- **Risk & Cost Estimator** — Quantifies technical debt, risk, and estimated effort for each modernisation path.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/legacy-tech-modernization/` | Screens and layouts (Next.js App Router routes). | 13 |
| `app/src/lib/legacy-modernization/` | Agent logic, data and helpers. | 8 |
| `app/public/videos/legacy-tech-modernization.mp4` | Public asset. | 1 |
| `app/src/lib/utils.ts` | Shared class-name helper. | 1 |

## Notes

- The catalogue entry in the platform is in `knexus/app/src/data/agents.ts` (search for `id: "legacy-tech-modernization"`).
- Shared platform files (layout, login, styles) are not copied here. Read them in `knexus/app`.
