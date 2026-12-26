# Engineering Observability Command Center

A unified observability command center for engineering teams — correlating logs, metrics, traces, and deployments into one operating picture, with anomalies triaged before they page anyone.

| Field | Value |
|---|---|
| Catalogue id | `engineering-observability-command-center` |
| Category | IT, Operations |
| Scope | Process |
| Autonomy | Automated |
| Access link in the platform | `/agents/engineering-observability-command-center/console` |
| Console route | `/agents/engineering-observability-command-center/console` |

## Capabilities (from the catalogue)

- Unified correlation of logs, metrics, traces, and deployment events
- Automated anomaly triage before pages are sent
- Service dependency mapping for faster root-cause analysis
- Deployment-to-incident correlation to catch bad releases fast
- Noise reduction across alerting channels

## Sub-agents (from the catalogue)

- **Telemetry Correlator** — Unifies logs, metrics, and traces into a single incident timeline.
- **Anomaly Triage Agent** — Automatically classifies and prioritises anomalies before they reach on-call.
- **Deployment Watcher** — Flags deployments that correlate with new incidents or regressions.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/engineering-observability-command-center/` | Screens and layouts (Next.js App Router routes). | 11 |
| `app/src/lib/engineering-observability/` | Agent logic, data and helpers. | 8 |
| `app/public/videos/engineering-observability-command-center.mp4` | Public asset. | 1 |

## Notes

- The catalogue entry in the platform is in `knexus/app/src/data/agents.ts` (search for `id: "engineering-observability-command-center"`).
- Shared platform files (layout, login, styles) are not copied here. Read them in `knexus/app`.
