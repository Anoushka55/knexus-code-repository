# Cost Optimization Ledger

Identify cost-reduction levers across your technology estate with AI-driven spend analysis.

| Field | Value |
|---|---|
| Catalogue id | `cost-optimization-ledger` |
| Category | Finance, Operations |
| Scope | Process |
| Autonomy | Guided |
| Accuracy (as listed) | 95% |
| Access link in the platform | `/agents/cost-optimization-ledger/console` |
| Console route | `/agents/cost-optimization-ledger/console` |

## Capabilities (from the catalogue)

- Cloud spend anomaly detection and rightsizing
- Software licence waste identification
- Vendor contract benchmarking
- Technology spend heatmap by business unit
- Savings opportunity tracking and realisation reporting

## Sub-agents (from the catalogue)

- **Spend Analyst** — Aggregates and categorises technology spend across all cost centres.
- **Optimisation Adviser** — Identifies and ranks cost-reduction opportunities by impact and effort.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/cost-optimization-ledger/` | Screens and layouts (Next.js App Router routes). | 4 |
| `app/src/lib/simple-console/` | Shared small-console shell, pages and config. The config for this agent is the `cost-optimization-ledger` entry in `data.ts` inside this folder. | 5 |
| `app/src/data/agents.ts` | The app's agent catalogue for all agents. This agent's entry is the `cost-optimization-ledger` record in this file. | 1 |
| `app/src/lib/utils.ts` | Shared class-name helper. | 1 |

## Notes

- This agent uses the shared small-console pattern. Its 4 route files point to `@/lib/simple-console/pages` and `@/lib/simple-console/Shell`.
- The text, table rows and report heading for this agent are in `app/src/lib/simple-console/data.ts` under the `cost-optimization-ledger` key.
- The title, description, capabilities, scope and autonomy come from `app/src/data/agents.ts`.
