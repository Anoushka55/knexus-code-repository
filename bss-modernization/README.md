# BSS Modernization

Automate BSS transformation assessments and generate vendor-neutral modernisation blueprints.

| Field | Value |
|---|---|
| Catalogue id | `bss-modernization` |
| Category | Operations |
| Scope | Enterprise |
| Autonomy | Guided |
| Accuracy (as listed) | 92% |
| Access link in the platform | `/agents/bss-modernization/console` |
| Console route | `/agents/bss-modernization/console` |

## Capabilities (from the catalogue)

- BSS functional capability maturity assessment
- Vendor-neutral modernisation blueprint generation
- Order-to-cash process gap analysis
- Product catalogue complexity scoring
- RFP generation for BSS platform selection

## Sub-agents (from the catalogue)

- **BSS Assessor** — Evaluates current BSS capabilities across billing, ordering, and CRM domains.
- **Blueprint Architect** — Designs a target-state BSS architecture aligned to business goals.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/bss-modernization/` | Screens and layouts (Next.js App Router routes). | 4 |
| `app/src/lib/simple-console/` | Shared small-console shell, pages and config. The config for this agent is the `bss-modernization` entry in `data.ts` inside this folder. | 5 |
| `app/src/data/agents.ts` | The app's agent catalogue for all agents. This agent's entry is the `bss-modernization` record in this file. | 1 |
| `app/src/lib/utils.ts` | Shared class-name helper. | 1 |

## Notes

- This agent uses the shared small-console pattern. Its 4 route files point to `@/lib/simple-console/pages` and `@/lib/simple-console/Shell`.
- The text, table rows and report heading for this agent are in `app/src/lib/simple-console/data.ts` under the `bss-modernization` key.
- The title, description, capabilities, scope and autonomy come from `app/src/data/agents.ts`.
