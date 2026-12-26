# DCF

A DCF model estimates a company's intrinsic value by forecasting its future cash flows and discounting them to present value.

| Field | Value |
|---|---|
| Catalogue id | `dcf-agent` |
| Category | Finance |
| Scope | Process |
| Autonomy | Guided |
| Accuracy (as listed) | 94% |
| Access link in the platform | `/agents/dcf-agent/console` |
| Console route | `/agents/dcf-agent/console` |

## Capabilities (from the catalogue)

- Automated free cash flow forecasting from historical financials
- WACC and discount rate calculation
- Terminal value modelling (perpetuity growth and exit multiple)
- Sensitivity and scenario analysis
- Valuation summary report generation

## Sub-agents (from the catalogue)

- **Forecast Builder** — Projects future revenue, margins, and cash flows from historical trends.
- **Discount Rate Calculator** — Derives WACC and risk-adjusted discount rates from market data.
- **Valuation Synthesiser** — Combines forecasts and discount rates into a final intrinsic value estimate.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/dcf-agent/` | Screens and layouts (Next.js App Router routes). | 4 |
| `app/src/lib/simple-console/` | Shared small-console shell, pages and config. The config for this agent is the `dcf-agent` entry in `data.ts` inside this folder. | 5 |
| `app/src/data/agents.ts` | The app's agent catalogue for all agents. This agent's entry is the `dcf-agent` record in this file. | 1 |
| `app/src/lib/utils.ts` | Shared class-name helper. | 1 |

## Notes

- This agent uses the shared small-console pattern. Its 4 route files point to `@/lib/simple-console/pages` and `@/lib/simple-console/Shell`.
- The text, table rows and report heading for this agent are in `app/src/lib/simple-console/data.ts` under the `dcf-agent` key.
- The title, description, capabilities, scope and autonomy come from `app/src/data/agents.ts`.
