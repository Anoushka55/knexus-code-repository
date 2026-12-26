# KNexus code repository

This repository holds the code for each KNexus agent in one place, so a reader can
find and read it easily.

There are two parts:

- **`knexus/`** holds the full KNexus platform app from `knexus-main (1).zip`, kept
  exactly as it came. It hosts all 23 agents in one Next.js site.
- **One top-level folder per agent** holds the code for that agent by itself, cut
  out of the platform (or from its own ZIP). Each folder has a `README.md` that says
  where to start.

## Full platform

| Folder | What is inside |
|---|---|
| [`knexus/`](knexus/) | The full KNexus Next.js 15 platform app, unchanged, with all 23 catalogue agents. Read [`knexus/README.md`](knexus/README.md) for the agent list and where each agent lives. |

## Agent folders

| Folder | Agent | What is inside |
|---|---|---|
| [`datacenter/`](datacenter/) | Datacenter Lifecycle Intelligence (EAiQ) | Next.js 15 web app (EAi screens and command centre), data centre ontology, and an earlier code snapshot. Its own delivery, not from the knexus app. |
| [`ai-operations/`](ai-operations/) | AI SRE Operations / AI Operations (AIOps) | `app/` is the AI Operations Control Tower from its own ZIP. `knexus-console/` is the AIOps console cut from `knexus/`, with its Python data scripts. |
| [`antipiracy/`](antipiracy/) | Anti-Piracy Command Center | `app/` is the S. Chand Anti-Piracy Command Center from its own ZIP. `knexus-console/` is the same prototype as ported into `knexus/`. |
| [`portfolio-rationalization/`](portfolio-rationalization/) | Portfolio Rationalization | Screens, logic and API routes cut from `knexus/`. |
| [`enterprise-architecture-agent/`](enterprise-architecture-agent/) | Enterprise Architecture | Screens, logic, components and API routes cut from `knexus/`. |
| [`legacy-tech-modernization/`](legacy-tech-modernization/) | Legacy Tech Modernization | Screens, logic and demo video cut from `knexus/`. |
| [`engineering-observability-command-center/`](engineering-observability-command-center/) | Engineering Observability Command Center | Screens, logic and demo video cut from `knexus/`. |
| [`demand-planning-agent/`](demand-planning-agent/) | Demand Planning | Screens, logic and demo video cut from `knexus/`. |
| [`kpmg-dice/`](kpmg-dice/) | DICE (and Customer Journey Command Center) | The full DICE console: screens, logic and its own AI API route, cut from `knexus/`. It also serves the Customer Journey Command Center catalogue entry. |
| [`ai-spend-optimization/`](ai-spend-optimization/) | AI Spend Optimization | Small console: screens, shared shell, catalogue entry and demo video, cut from `knexus/`. |
| [`dcf-agent/`](dcf-agent/) | DCF | Small console cut from `knexus/`. |
| [`customer-intelligence-sentinal/`](customer-intelligence-sentinal/) | Customer Intelligence Sentinel | Small console cut from `knexus/`. |
| [`ticket-dispatch/`](ticket-dispatch/) | Ticket Dispatch | Small console cut from `knexus/`. |
| [`next-best-action-agent/`](next-best-action-agent/) | Next Best Action | Small console cut from `knexus/`. |
| [`cloud-infra-assessment/`](cloud-infra-assessment/) | Cloud Infra Assessment | Small console cut from `knexus/`. |
| [`strategy-navigator/`](strategy-navigator/) | Strategy Navigator | Small console cut from `knexus/`. |
| [`platform-calibre/`](platform-calibre/) | Platform Calibre | Small console cut from `knexus/`. |
| [`bss-modernization/`](bss-modernization/) | BSS Modernization | Small console cut from `knexus/`. |
| [`cost-optimization-ledger/`](cost-optimization-ledger/) | Cost Optimization Ledger | Small console cut from `knexus/`. |
| [`enterprise-assessment-prism/`](enterprise-assessment-prism/) | Enterprise Assessment Prism | Small console cut from `knexus/`. |
| [`compliance-compass/`](compliance-compass/) | Compliance Compass | Small console cut from `knexus/`. |
| [`process-forge/`](process-forge/) | Process Forge | Small console cut from `knexus/`. |

The folder `datacenter/` has no `knexus-console/` copy because the platform has no
Datacenter screens: its catalogue entry links to an external app.

## How to read this repository

1. Open the folder of the agent you want, or `knexus/` for the full platform.
2. Read its `README.md`. It gives a short guide and says which file to read first.
3. For a cut-out agent folder, files keep the same paths as in `knexus/app`, so
   `@/...` imports match. To run the code, use the full app in `knexus/app`.
4. The platform's own guide in `knexus/README.md` lists all 23 agents and says where
   each one lives in the code.

## Adding another agent

Add a new top-level folder with the agent name. Put the code, its documents and a
short `README.md` in it, then add a row to the table above.
