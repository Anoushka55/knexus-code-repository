# Compliance Compass

Navigate regulatory requirements and generate compliance gap reports with automated evidence mapping.

| Field | Value |
|---|---|
| Catalogue id | `compliance-compass` |
| Category | Finance, Operations |
| Scope | Process |
| Autonomy | Guided |
| Accuracy (as listed) | 93% |
| Access link in the platform | `/agents/compliance-compass/console` |
| Console route | `/agents/compliance-compass/console` |

## Capabilities (from the catalogue)

- Multi-framework compliance mapping (GDPR, ISO 27001, SOC 2)
- Automated evidence collection from control owners
- Gap analysis with remediation priority scoring
- Audit-ready compliance posture reports
- Real-time compliance dashboard with trend tracking

## Sub-agents (from the catalogue)

- **Requirement Mapper** — Maps regulatory controls to internal policies and procedures.
- **Evidence Collector** — Gathers and organises evidence from control owners automatically.
- **Gap Analyser** — Identifies control deficiencies and generates remediation recommendations.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/compliance-compass/` | Screens and layouts (Next.js App Router routes). | 4 |
| `app/src/lib/simple-console/` | Shared small-console shell, pages and config. The config for this agent is the `compliance-compass` entry in `data.ts` inside this folder. | 5 |
| `app/src/data/agents.ts` | The app's agent catalogue for all agents. This agent's entry is the `compliance-compass` record in this file. | 1 |
| `app/src/lib/utils.ts` | Shared class-name helper. | 1 |

## Notes

- This agent uses the shared small-console pattern. Its 4 route files point to `@/lib/simple-console/pages` and `@/lib/simple-console/Shell`.
- The text, table rows and report heading for this agent are in `app/src/lib/simple-console/data.ts` under the `compliance-compass` key.
- The title, description, capabilities, scope and autonomy come from `app/src/data/agents.ts`.
