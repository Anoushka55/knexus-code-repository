# AI SRE Operations (AIOps) console from the knexus platform

Monitor network and IT operations in real time, predicting incidents before they impact service.

| Field | Value |
|---|---|
| Catalogue id | `aiops-sentry` |
| Category | IT, Operations, SRE |
| Scope | Process |
| Autonomy | Automated |
| Accuracy (as listed) | 96% |
| Access link in the platform | `/agents/aiops-sentry/console` |
| Console route | `/agents/aiops-sentry/console` |

## Capabilities (from the catalogue)

- Anomaly detection across infrastructure metrics and logs
- Root cause analysis with dependency graph mapping
- Predictive incident forecasting (30-min horizon)
- Automated L1 runbook execution
- SLA breach early-warning notifications

## Sub-agents (from the catalogue)

- **Event Correlator** — Groups related alerts into incidents and suppresses noise.
- **Root Cause Analyser** — Traces incidents back to contributing factors using topology data.
- **Remediation Bot** — Executes approved runbooks to restore service autonomously.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/aiops-sentry/` | Screens and layouts (Next.js App Router routes). | 16 |
| `app/src/components/aiops/` | UI components used by this agent. | 11 |
| `app/src/lib/aiops/` | Agent logic, data and helpers. | 13 |
| `app/usecases/common/` | Python data scripts for the AIOps screens (see the README inside each use case). | 1 |
| `app/usecases/fibre-cut/` | Python data scripts for the AIOps screens (see the README inside each use case). | 5 |
| `app/usecases/predictive-congestion/` | Python data scripts for the AIOps screens (see the README inside each use case). | 6 |

## Notes

- `app/usecases/` has the Python scripts for the congestion and fibre-cut screens. Each use case has its own `README.md`.
- The console pages are under `app/src/app/agents/aiops-sentry/console/`.
- A separate AIOps app (from another delivery) is in `../app/` of this folder.
