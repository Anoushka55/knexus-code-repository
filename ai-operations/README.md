# AI Operations (AIOps) agent

This folder holds the AI Operations agent code in two parts:

- **`app/`** is the "AI Operations Control Tower" from `strata-resolve-ai-main.zip`:
  an enterprise AIOps console for managed telecom and IT services.
- **`knexus-console/`** is the AI SRE Operations (AIOps) console cut from the KNexus
  platform (`knexus/`), with its Python data scripts for the congestion and fibre-cut
  screens. Read [`knexus-console/README.md`](knexus-console/README.md) for its file map.

The main app shows the path from raw operational signal to autonomous action:

> Discover → Map → Observe → Correlate → Predict → Simulate → Act → Update

## Start here

1. Read [`app/README.md`](app/README.md). It covers the three scenarios in the demo
   data (SD-WAN degradation, cloud capacity saturation, security anomaly), all screens,
   Demo Mode, the live simulation and the architecture.
2. Read [`app/CLAUDE.md`](app/CLAUDE.md) before you change code. It gives the stack,
   the route file conventions and the rules for changes.
3. Read [`app/dataset/README.md`](app/dataset/README.md) for the 24 CSV sheets and
   their key identifiers.

## Folder layout

| Path | What it is |
|---|---|
| `app/src/routes/` | One file per screen (TanStack file-based routes, name `app.<screen>.tsx`). |
| `app/src/lib/aiops/` | The central operational data model: catalog, telemetry, events, CMDB graph, problems, assets, discovery, changes, integrations, ITSM, digital twin, predictions and the deterministic copilot. |
| `app/src/components/aiops/` | Shared AIOps components such as cards, charts, the problem drawer and the topology canvas. |
| `app/src/components/ui/` | Shared UI primitives. |
| `app/dataset/` | 24 CSV data sheets plus `README.md`. |
| `app/scripts/` | Dataset export and model verification scripts. |

## Run the app

```bash
cd app
npm install
npm run dev     # http://localhost:5173
```

Sign in with any credentials, or use "Continue with SSO".

Other scripts: `npm run build`, `npm run lint`, `npm run export:dataset`.

## Notes

- The app is frontend-only. It has no backend, no external API calls and no AI service
  calls. All data comes from `src/lib/aiops/`.
- The demo and its live simulation are deterministic: the same input always gives the
  same numbers.
- There are no `.env` files and no credentials in this folder.
