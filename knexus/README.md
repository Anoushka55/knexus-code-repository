# KNexus platform (all agents)

This folder holds the full KNexus platform app from `knexus-main (1).zip`. It is the
main Next.js app that hosts the agents in one site: the public pages, the agent
catalogue, the consoles for each agent, and the shared login.

`app/` is kept **exactly as it came in the ZIP**. Nothing in it is changed.

The other top-level folders hold cut-outs of each agent for easy reading. They are
copies of the files for one agent, with the same paths as in `knexus/app`. The full
platform stays untouched here.

## Start here

1. Read `app/package.json` for the stack and the scripts.
2. Read `app/src/data/agents.ts` for the full agent catalogue: title, description,
   category, capabilities, sub-agents, scope, autonomy and the console link.
3. For one agent, open `app/src/app/agents/<agent-id>/console/` for its screens and
   `app/src/lib/` for its logic. The table below says where each agent lives.

## Folder layout

| Path | What it is |
|---|---|
| `app/src/app/agents/<id>/` | One folder per agent console (Next.js App Router routes). |
| `app/src/app/agents/[id]/page.tsx` | The shared catalogue detail page for every agent. |
| `app/src/app/api/` | API routes (auth, chat, enterprise architecture, portfolio rationalization, and more). |
| `app/src/lib/<module>/` | Agent logic and data. |
| `app/src/components/` | Shared UI components. |
| `app/src/data/agents.ts` | The agent catalogue. |
| `app/public/` | Logos and 4 agent demo videos. |
| `app/usecases/` | Python data scripts for the AIOps screens (fibre cut, predictive congestion). |

## Run the platform

```bash
cd app
npm install
npm run dev       # http://localhost:3000
```

Other scripts: `npm run build`, `npm run start`, `npm run lint`.

Environment variables used by the code:

| Variable | Use |
|---|---|
| `ANTHROPIC_API_KEY` | Server-side AI calls (for example the DICE console proxy and the chat routes). With no key, the code stays on mock data. |
| `SSO_SHARED_SECRET` | Signs the SSO launch link. |

No `.env` file is in this folder.

## Agents in the platform (23)

Each row links to the separate read-only cut-out folder, where one exists.

| # | Agent | Catalogue id | Code in `knexus/app` | Separate folder |
|---|---|---|---|---|
| 1 | Datacenter Lifecycle Intelligence | `datacenter-lifecycle-intelligence` | No screens here; the catalogue links to `https://datcenter.vercel.app/` | `datacenter/` (earlier delivery) |
| 2 | AI SRE Operations (AIOps) | `aiops-sentry` | `src/app/agents/aiops-sentry/`, `src/lib/aiops/`, `src/components/aiops/`, `usecases/` | `ai-operations/knexus-console/` |
| 3 | Portfolio Rationalization | `portfolio-rationalization` | `src/app/agents/portfolio-rationalization/`, `src/lib/portfolio-rationalization/`, `src/app/api/portfolio-rationalization/` | `portfolio-rationalization/` |
| 4 | Enterprise Architecture | `enterprise-architecture-agent` | `src/app/agents/enterprise-architecture-agent/`, `src/lib/enterprise-architecture/`, `src/app/api/enterprise-architecture/` | `enterprise-architecture-agent/` |
| 5 | Anti-Piracy Command Center | `anti-piracy-command-center` | `src/app/agents/anti-piracy-command-center/`, `src/lib/anti-piracy/` | `antipiracy/knexus-console/` |
| 6 | Legacy Tech Modernization | `legacy-tech-modernization` | `src/app/agents/legacy-tech-modernization/`, `src/lib/legacy-modernization/` | `legacy-tech-modernization/` |
| 7 | Customer Journey Command Center | `customer-journey-command-center` | Uses the DICE console at `/agents/kpmg-dice/console` | `kpmg-dice/` (shared) |
| 8 | Engineering Observability Command Center | `engineering-observability-command-center` | `src/app/agents/engineering-observability-command-center/`, `src/lib/engineering-observability/` | `engineering-observability-command-center/` |
| 9 | AI Spend Optimization | `ai-spend-optimization` | `src/app/agents/ai-spend-optimization/`, shared small-console in `src/lib/simple-console/` | `ai-spend-optimization/` |
| 10 | DCF | `dcf-agent` | `src/app/agents/dcf-agent/`, shared small-console | `dcf-agent/` |
| 11 | Customer Intelligence Sentinel | `customer-intelligence-sentinal` | `src/app/agents/customer-intelligence-sentinal/`, shared small-console | `customer-intelligence-sentinal/` |
| 12 | Ticket Dispatch | `ticket-dispatch` | `src/app/agents/ticket-dispatch/`, shared small-console | `ticket-dispatch/` |
| 13 | Next Best Action | `next-best-action-agent` | `src/app/agents/next-best-action-agent/`, shared small-console | `next-best-action-agent/` |
| 14 | Demand Planning | `demand-planning-agent` | `src/app/agents/demand-planning-agent/`, `src/lib/demand-planning/` | `demand-planning-agent/` |
| 15 | DICE | `kpmg-dice` | `src/app/agents/kpmg-dice/`, `src/lib/kpmg-dice/` | `kpmg-dice/` |
| 16 | Cloud Infra Assessment | `cloud-infra-assessment` | `src/app/agents/cloud-infra-assessment/`, shared small-console | `cloud-infra-assessment/` |
| 17 | Strategy Navigator | `strategy-navigator` | `src/app/agents/strategy-navigator/`, shared small-console | `strategy-navigator/` |
| 18 | Platform Calibre | `platform-calibre` | `src/app/agents/platform-calibre/`, shared small-console | `platform-calibre/` |
| 19 | BSS Modernization | `bss-modernization` | `src/app/agents/bss-modernization/`, shared small-console | `bss-modernization/` |
| 20 | Cost Optimization Ledger | `cost-optimization-ledger` | `src/app/agents/cost-optimization-ledger/`, shared small-console | `cost-optimization-ledger/` |
| 21 | Enterprise Assessment Prism | `enterprise-assessment-prism` | `src/app/agents/enterprise-assessment-prism/`, shared small-console | `enterprise-assessment-prism/` |
| 22 | Compliance Compass | `compliance-compass` | `src/app/agents/compliance-compass/`, shared small-console | `compliance-compass/` |
| 23 | Process Forge | `process-forge` | `src/app/agents/process-forge/`, shared small-console | `process-forge/` |

## Notes on the separate folders

- Each agent folder holds `app/` with the same relative paths as here, for example
  `portfolio-rationalization/app/src/lib/portfolio-rationalization/` matches
  `knexus/app/src/lib/portfolio-rationalization/`.
- The 13 "small-console" agents (rows 9-13 and 16-23) share one shell and one data
  file. Each of their folders has the shared `simple-console/` files and the 4 route
  files. The text and table rows for the agent are in the `simple-console/data.ts`
  entry with the agent's id.
- `DICE` and `Customer Journey Command Center` share one console and one code base.
- The AIOps and Anti-Piracy consoles also have their own standalone deliveries in
  `ai-operations/app/` and `antipiracy/app/`.
