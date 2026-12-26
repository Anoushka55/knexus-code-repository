# Ticket Dispatch

Intelligently classify and route support tickets to the right team with zero manual triage.

| Field | Value |
|---|---|
| Catalogue id | `ticket-dispatch` |
| Category | Operations, IT |
| Scope | Task |
| Autonomy | Automated |
| Accuracy (as listed) | 96% |
| Access link in the platform | `/agents/ticket-dispatch/console` |
| Console route | `/agents/ticket-dispatch/console` |

## Capabilities (from the catalogue)

- Multi-label ticket classification using NLP
- Automatic priority and severity assignment
- SLA-aware routing to the right team queue
- Duplicate detection and ticket merging
- Real-time triage dashboard for ops leads

## Sub-agents (from the catalogue)

- **Classifier** — Applies NLP models to tag tickets with category, product, and severity.
- **Router** — Matches tagged tickets to the optimal queue based on SLA and skill rules.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/ticket-dispatch/` | Screens and layouts (Next.js App Router routes). | 4 |
| `app/src/lib/simple-console/` | Shared small-console shell, pages and config. The config for this agent is the `ticket-dispatch` entry in `data.ts` inside this folder. | 5 |
| `app/src/data/agents.ts` | The app's agent catalogue for all agents. This agent's entry is the `ticket-dispatch` record in this file. | 1 |
| `app/src/lib/utils.ts` | Shared class-name helper. | 1 |

## Notes

- This agent uses the shared small-console pattern. Its 4 route files point to `@/lib/simple-console/pages` and `@/lib/simple-console/Shell`.
- The text, table rows and report heading for this agent are in `app/src/lib/simple-console/data.ts` under the `ticket-dispatch` key.
- The title, description, capabilities, scope and autonomy come from `app/src/data/agents.ts`.
