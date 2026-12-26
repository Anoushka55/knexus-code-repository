# Enterprise Assessment Prism

Conduct comprehensive enterprise capability assessments with structured scoring and gap analysis.

| Field | Value |
|---|---|
| Catalogue id | `enterprise-assessment-prism` |
| Category | Customer Experience |
| Scope | Enterprise |
| Autonomy | Guided |
| Accuracy (as listed) | 94% |
| Access link in the platform | `/agents/enterprise-assessment-prism/console` |
| Console route | `/agents/enterprise-assessment-prism/console` |

## Capabilities (from the catalogue)

- Multi-domain capability maturity scoring
- Stakeholder survey design and automated analysis
- Benchmark comparison against industry peers
- Gap-to-initiative mapping with ROI estimates
- Board-ready transformation roadmap generation

## Sub-agents (from the catalogue)

- **Survey Orchestrator** — Designs, distributes, and analyses capability assessment surveys.
- **Benchmark Engine** — Compares scores against industry benchmarks and best practices.
- **Roadmap Architect** — Converts gap analysis into a prioritised transformation roadmap.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/enterprise-assessment-prism/` | Screens and layouts (Next.js App Router routes). | 4 |
| `app/src/lib/simple-console/` | Shared small-console shell, pages and config. The config for this agent is the `enterprise-assessment-prism` entry in `data.ts` inside this folder. | 5 |
| `app/src/data/agents.ts` | The app's agent catalogue for all agents. This agent's entry is the `enterprise-assessment-prism` record in this file. | 1 |
| `app/src/lib/utils.ts` | Shared class-name helper. | 1 |

## Notes

- This agent uses the shared small-console pattern. Its 4 route files point to `@/lib/simple-console/pages` and `@/lib/simple-console/Shell`.
- The text, table rows and report heading for this agent are in `app/src/lib/simple-console/data.ts` under the `enterprise-assessment-prism` key.
- The title, description, capabilities, scope and autonomy come from `app/src/data/agents.ts`.
