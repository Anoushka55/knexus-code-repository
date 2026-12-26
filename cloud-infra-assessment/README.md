# Cloud Infra Assessment

Evaluate cloud infrastructure maturity and produce a prioritised modernisation roadmap.

| Field | Value |
|---|---|
| Catalogue id | `cloud-infra-assessment` |
| Category | IT |
| Scope | Process |
| Autonomy | Guided |
| Accuracy (as listed) | 95% |
| Access link in the platform | `/agents/cloud-infra-assessment/console` |
| Console route | `/agents/cloud-infra-assessment/console` |

## Capabilities (from the catalogue)

- Cloud Maturity Model (CMM) scoring across 6 domains
- Automated evidence collection from cloud APIs
- Capability gap heatmap generation
- Prioritised modernisation backlog with effort estimates
- Executive-ready assessment report export

## Sub-agents (from the catalogue)

- **Evidence Collector** — Pulls configuration and usage data from AWS, Azure, and GCP APIs.
- **Maturity Scorer** — Applies CMM rubrics to score each cloud domain.
- **Roadmap Builder** — Ranks gaps by business impact and produces a sequenced modernisation plan.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/cloud-infra-assessment/` | Screens and layouts (Next.js App Router routes). | 4 |
| `app/src/lib/simple-console/` | Shared small-console shell, pages and config. The config for this agent is the `cloud-infra-assessment` entry in `data.ts` inside this folder. | 5 |
| `app/src/data/agents.ts` | The app's agent catalogue for all agents. This agent's entry is the `cloud-infra-assessment` record in this file. | 1 |
| `app/src/lib/utils.ts` | Shared class-name helper. | 1 |

## Notes

- This agent uses the shared small-console pattern. Its 4 route files point to `@/lib/simple-console/pages` and `@/lib/simple-console/Shell`.
- The text, table rows and report heading for this agent are in `app/src/lib/simple-console/data.ts` under the `cloud-infra-assessment` key.
- The title, description, capabilities, scope and autonomy come from `app/src/data/agents.ts`.
