# AI Spend Optimization

Track and optimise AI and cloud spend across models, teams, and workloads — surfacing cost drivers, idle capacity, and rightsizing opportunities before the invoice lands.

| Field | Value |
|---|---|
| Catalogue id | `ai-spend-optimization` |
| Category | Finance, IT |
| Scope | Process |
| Autonomy | Guided |
| Access link in the platform | `/agents/ai-spend-optimization/console` |
| Console route | `/agents/ai-spend-optimization/console` |

## Capabilities (from the catalogue)

- Unified AI and cloud spend visibility across providers
- Cost attribution by team, workload, and use case
- Token and inference spend tracking per model
- Idle and over-provisioned capacity detection
- Rightsizing and model-tier recommendations with projected savings

## Sub-agents (from the catalogue)

- **Spend Aggregator** — Consolidates billing and usage data across AI, cloud, and licence providers.
- **Attribution Engine** — Maps spend to teams, workloads, and use cases for chargeback and showback.
- **Savings Recommender** — Identifies rightsizing, model-tier, and consolidation opportunities with projected savings.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/ai-spend-optimization/` | Screens and layouts (Next.js App Router routes). | 4 |
| `app/src/lib/simple-console/` | Shared small-console shell, pages and config. The config for this agent is the `ai-spend-optimization` entry in `data.ts` inside this folder. | 5 |
| `app/public/videos/ai-spend-optimization.mp4` | Public asset. | 1 |
| `app/src/data/agents.ts` | The app's agent catalogue for all agents. This agent's entry is the `ai-spend-optimization` record in this file. | 1 |
| `app/src/lib/utils.ts` | Shared class-name helper. | 1 |

## Notes

- This agent uses the shared small-console pattern. Its 4 route files point to `@/lib/simple-console/pages` and `@/lib/simple-console/Shell`.
- The text, table rows and report heading for this agent are in `app/src/lib/simple-console/data.ts` under the `ai-spend-optimization` key.
- The title, description, capabilities, scope and autonomy come from `app/src/data/agents.ts`.
