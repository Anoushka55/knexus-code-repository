# Platform Calibre

Benchmark your platform architecture against industry standards and surface capability gaps.

| Field | Value |
|---|---|
| Catalogue id | `platform-calibre` |
| Category | IT |
| Scope | Task |
| Autonomy | Guided |
| Accuracy (as listed) | 93% |
| Access link in the platform | `/agents/platform-calibre/console` |
| Console route | `/agents/platform-calibre/console` |

## Capabilities (from the catalogue)

- TM Forum Open API compliance scoring
- Microservices maturity assessment
- API catalogue completeness audit
- Platform scalability and resilience benchmarking
- Gap-to-roadmap recommendation generation

## Sub-agents (from the catalogue)

- **API Auditor** — Scans API catalogues and scores compliance with TM Forum standards.
- **Architecture Reviewer** — Assesses microservices maturity and resilience patterns.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/platform-calibre/` | Screens and layouts (Next.js App Router routes). | 4 |
| `app/src/lib/simple-console/` | Shared small-console shell, pages and config. The config for this agent is the `platform-calibre` entry in `data.ts` inside this folder. | 5 |
| `app/src/data/agents.ts` | The app's agent catalogue for all agents. This agent's entry is the `platform-calibre` record in this file. | 1 |
| `app/src/lib/utils.ts` | Shared class-name helper. | 1 |

## Notes

- This agent uses the shared small-console pattern. Its 4 route files point to `@/lib/simple-console/pages` and `@/lib/simple-console/Shell`.
- The text, table rows and report heading for this agent are in `app/src/lib/simple-console/data.ts` under the `platform-calibre` key.
- The title, description, capabilities, scope and autonomy come from `app/src/data/agents.ts`.
