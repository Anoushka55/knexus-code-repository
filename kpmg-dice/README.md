# DICE

An AI intelligence layer on Salesforce/Agentforce that listens to every customer touchpoint — calls, chats, site visits, payments — and writes the real pipeline status back into the CRM in real time.

The same console also serves the catalogue entry **Customer Journey Command Center** (`customer-journey-command-center`). Its access link points here: `/agents/kpmg-dice/console`.

| Field | Value |
|---|---|
| Catalogue id | `kpmg-dice` |
| Category | Sales, Customer Experience, Marketing |
| Scope | Enterprise |
| Autonomy | Automated |
| Accuracy (as listed) | 97% |
| Access link in the platform | `/agents/kpmg-dice/console` |
| Console route | `/agents/kpmg-dice/console` |

## Capabilities (from the catalogue)

- Real-time call, chat, and site-visit intelligence with live CRM write-back
- Full customer-journey tracking across leads, engagements, site visits, bookings, payments, and service tickets
- AI copilots for sales, payments, and service, plus persona mapping and campaign ROI analytics
- Manager rollups — pipeline velocity, project portfolio, prioritised risk, and team performance
- 11 AI agents that validate leads, detect churn and intent, and flag revenue at risk
- Evidence-backed scoring — every flag shows the exact signals behind it, not a black-box number

## Sub-agents (from the catalogue)

- **Lead Validation Agent** — Cross-checks CRM-entered leads against real touchpoint activity to catch dead or stale pipeline early.
- **Live Call Intelligence Agent** — Transcribes and analyses calls in real time, updating status and Do Not Contact flags before the call ends.
- **Churn & Intent Detector** — Scores customer intent and churn risk from calls, chats, and site-visit signals across the journey.
- **Persona Mapping Agent** — Builds evidence-backed buyer-persona scores from cross-channel behaviour to guide sales and campaigns.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/kpmg-dice/` | Screens and layouts (Next.js App Router routes). | 35 |
| `app/src/lib/kpmg-dice/` | Agent logic, data and helpers. | 172 |
| `app/public/kpmg-dice-logo.png` | Public asset. | 1 |

## Notes

- 35 route files live under `app/src/app/agents/kpmg-dice/`, including its own AI proxy at `api/ai/route.ts`.
- 172 logic and UI files live under `app/src/lib/kpmg-dice/`.
- The API route uses `ANTHROPIC_API_KEY` on the server. With no key it falls back to mock data.
