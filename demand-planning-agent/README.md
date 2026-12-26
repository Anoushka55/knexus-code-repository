# Demand Planning

Forecast demand and align supply plans across products and regions using AI-driven trend and seasonality analysis.

| Field | Value |
|---|---|
| Catalogue id | `demand-planning-agent` |
| Category | Operations, Finance |
| Scope | Process |
| Autonomy | Guided |
| Accuracy (as listed) | 95% |
| Access link in the platform | `/agents/demand-planning-agent/console` |
| Console route | `/agents/demand-planning-agent/console` |

## Capabilities (from the catalogue)

- Demand forecasting with trend and seasonality decomposition
- Supply plan alignment across products and regions
- Forecast accuracy tracking and bias detection
- Scenario modelling for demand shocks
- Exception flagging where plan and capacity diverge

## Sub-agents (from the catalogue)

- **Trend Decomposer** — Separates trend, seasonality and noise from historical demand.
- **Plan Reconciler** — Aligns the demand forecast against supply capacity by region.
- **Accuracy Monitor** — Tracks forecast error over time and surfaces systematic bias.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/demand-planning-agent/` | Screens and layouts (Next.js App Router routes). | 14 |
| `app/src/lib/demand-planning/` | Agent logic, data and helpers. | 18 |
| `app/public/videos/demand-planning-agent.mp4` | Public asset. | 1 |

## Notes

- The catalogue entry in the platform is in `knexus/app/src/data/agents.ts` (search for `id: "demand-planning-agent"`).
- Shared platform files (layout, login, styles) are not copied here. Read them in `knexus/app`.
