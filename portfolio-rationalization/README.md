# Portfolio Rationalization

Score applications against business value and technical health to rationalise your technology portfolio.

| Field | Value |
|---|---|
| Catalogue id | `portfolio-rationalization` |
| Category | Finance, IT |
| Scope | Process |
| Autonomy | Guided |
| Accuracy (as listed) | 95% |
| Access link in the platform | `/agents/portfolio-rationalization/console` |
| Console route | `/agents/portfolio-rationalization/console` |

## Capabilities (from the catalogue)

- Application inventory and dependency mapping
- Business value and technical health scoring (7 dimensions)
- Rationalisation scenario modelling (retire/replatform/retain)
- Cost avoidance quantification
- Portfolio roadmap with sequenced retirement plan

## Sub-agents (from the catalogue)

- **Inventory Auditor** — Discovers and catalogues all applications, owners, and dependencies.
- **Health Scorer** — Rates each application across value, cost, risk, and technical debt dimensions.
- **Rationalization Planner** — Generates an optimised rationalisation roadmap with cost projections.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/portfolio-rationalization/` | Screens and layouts (Next.js App Router routes). | 12 |
| `app/src/app/api/portfolio-rationalization/` | API routes for this agent. | 4 |
| `app/src/lib/portfolio-rationalization/` | Agent logic, data and helpers. | 10 |

## Notes

- The catalogue entry in the platform is in `knexus/app/src/data/agents.ts` (search for `id: "portfolio-rationalization"`).
- Shared platform files (layout, login, styles) are not copied here. Read them in `knexus/app`.
