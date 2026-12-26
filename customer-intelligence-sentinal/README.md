# Customer Intelligence Sentinel

Surface churn risk and growth opportunities by analysing customer signals across every touchpoint in real time.

| Field | Value |
|---|---|
| Catalogue id | `customer-intelligence-sentinal` |
| Category | Customer Experience, Sales |
| Scope | Process |
| Autonomy | Guided |
| Accuracy (as listed) | 98% |
| Access link in the platform | `/agents/customer-intelligence-sentinal/console` |
| Console route | `/agents/customer-intelligence-sentinal/console` |

## Capabilities (from the catalogue)

- Real-time churn risk scoring across all accounts
- Next-best-action recommendations for account managers
- Sentiment analysis from support tickets and NPS data
- Expansion opportunity identification in existing accounts
- Automated executive briefing packs

## Sub-agents (from the catalogue)

- **Signal Aggregator** — Collects and normalises data from CRM, support, and usage platforms.
- **Churn Predictor** — Scores accounts on churn probability using behavioural patterns.
- **Growth Scout** — Identifies upsell and cross-sell signals within the customer base.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/customer-intelligence-sentinal/` | Screens and layouts (Next.js App Router routes). | 4 |
| `app/src/lib/simple-console/` | Shared small-console shell, pages and config. The config for this agent is the `customer-intelligence-sentinal` entry in `data.ts` inside this folder. | 5 |
| `app/src/data/agents.ts` | The app's agent catalogue for all agents. This agent's entry is the `customer-intelligence-sentinal` record in this file. | 1 |
| `app/src/lib/utils.ts` | Shared class-name helper. | 1 |

## Notes

- This agent uses the shared small-console pattern. Its 4 route files point to `@/lib/simple-console/pages` and `@/lib/simple-console/Shell`.
- The text, table rows and report heading for this agent are in `app/src/lib/simple-console/data.ts` under the `customer-intelligence-sentinal` key.
- The title, description, capabilities, scope and autonomy come from `app/src/data/agents.ts`.
