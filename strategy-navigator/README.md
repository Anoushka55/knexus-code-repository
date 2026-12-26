# Strategy Navigator

Generate structured strategic analyses from market data to position your organisation for competitive advantage.

| Field | Value |
|---|---|
| Catalogue id | `strategy-navigator` |
| Category | Operations |
| Scope | Enterprise |
| Autonomy | Guided |
| Accuracy (as listed) | 95% |
| Access link in the platform | `/agents/strategy-navigator/console` |
| Console route | `/agents/strategy-navigator/console` |

## Capabilities (from the catalogue)

- Automated SWOT and competitive landscape analysis
- Market sizing and growth trajectory modelling
- Scenario planning with Monte Carlo simulations
- Strategy brief generation aligned to company OKRs
- Stakeholder-ready presentation pack export

## Sub-agents (from the catalogue)

- **Market Intelligence Agent** — Collects and synthesises competitor, market, and regulatory signals.
- **Framework Analyst** — Applies strategic frameworks (SWOT, Porter's, Blue Ocean) to structured inputs.
- **Narrative Writer** — Converts analysis outputs into board-ready strategic narratives.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/strategy-navigator/` | Screens and layouts (Next.js App Router routes). | 4 |
| `app/src/lib/simple-console/` | Shared small-console shell, pages and config. The config for this agent is the `strategy-navigator` entry in `data.ts` inside this folder. | 5 |
| `app/src/data/agents.ts` | The app's agent catalogue for all agents. This agent's entry is the `strategy-navigator` record in this file. | 1 |
| `app/src/lib/utils.ts` | Shared class-name helper. | 1 |

## Notes

- This agent uses the shared small-console pattern. Its 4 route files point to `@/lib/simple-console/pages` and `@/lib/simple-console/Shell`.
- The text, table rows and report heading for this agent are in `app/src/lib/simple-console/data.ts` under the `strategy-navigator` key.
- The title, description, capabilities, scope and autonomy come from `app/src/data/agents.ts`.
