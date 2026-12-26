# Process Forge

Redesign and automate business processes using AI-driven workflow analysis and optimisation.

| Field | Value |
|---|---|
| Catalogue id | `process-forge` |
| Category | Operations |
| Scope | Process |
| Autonomy | Automated |
| Accuracy (as listed) | 92% |
| Access link in the platform | `/agents/process-forge/console` |
| Console route | `/agents/process-forge/console` |

## Capabilities (from the catalogue)

- Process mining from event logs and system data
- Bottleneck and waste identification
- AI-generated process redesign blueprints
- Automation opportunity scoring with ROI estimates
- Change impact simulation before deployment

## Sub-agents (from the catalogue)

- **Process Miner** — Extracts and visualises as-is process flows from system event logs.
- **Optimisation Engine** — Identifies waste and generates to-be process designs.
- **Automation Scorer** — Ranks automation opportunities by ROI, effort, and feasibility.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/process-forge/` | Screens and layouts (Next.js App Router routes). | 4 |
| `app/src/lib/simple-console/` | Shared small-console shell, pages and config. The config for this agent is the `process-forge` entry in `data.ts` inside this folder. | 5 |
| `app/src/data/agents.ts` | The app's agent catalogue for all agents. This agent's entry is the `process-forge` record in this file. | 1 |
| `app/src/lib/utils.ts` | Shared class-name helper. | 1 |

## Notes

- This agent uses the shared small-console pattern. Its 4 route files point to `@/lib/simple-console/pages` and `@/lib/simple-console/Shell`.
- The text, table rows and report heading for this agent are in `app/src/lib/simple-console/data.ts` under the `process-forge` key.
- The title, description, capabilities, scope and autonomy come from `app/src/data/agents.ts`.
