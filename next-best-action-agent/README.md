# Next Best Action

Recommend the single best next action for each customer in real time by blending intent signals, journey stage, and business rules.

| Field | Value |
|---|---|
| Catalogue id | `next-best-action-agent` |
| Category | Customer Experience, Sales |
| Scope | Process |
| Autonomy | Guided |
| Accuracy (as listed) | 95% |
| Access link in the platform | `/agents/next-best-action-agent/console` |
| Console route | `/agents/next-best-action-agent/console` |

## Capabilities (from the catalogue)

- Real-time next-best-action scoring per customer
- Intent detection from in-session behaviour
- Journey-stage aware offer selection
- Business-rule and eligibility enforcement
- Outcome feedback to retrain ranking

## Sub-agents (from the catalogue)

- **Intent Reader** — Infers what the customer is trying to do from live session signals.
- **Action Ranker** — Scores candidate actions against value, eligibility and journey stage.
- **Rule Guard** — Filters out actions the customer is not eligible for before they are offered.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/next-best-action-agent/` | Screens and layouts (Next.js App Router routes). | 4 |
| `app/src/lib/simple-console/` | Shared small-console shell, pages and config. The config for this agent is the `next-best-action-agent` entry in `data.ts` inside this folder. | 5 |
| `app/src/data/agents.ts` | The app's agent catalogue for all agents. This agent's entry is the `next-best-action-agent` record in this file. | 1 |
| `app/src/lib/utils.ts` | Shared class-name helper. | 1 |

## Notes

- This agent uses the shared small-console pattern. Its 4 route files point to `@/lib/simple-console/pages` and `@/lib/simple-console/Shell`.
- The text, table rows and report heading for this agent are in `app/src/lib/simple-console/data.ts` under the `next-best-action-agent` key.
- The title, description, capabilities, scope and autonomy come from `app/src/data/agents.ts`.
