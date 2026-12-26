# Anti-Piracy Command Center from the knexus platform

Run the full IP-protection enforcement loop — from discovery and investigation through evidence, legal approval, takedown, and reappearance monitoring.

| Field | Value |
|---|---|
| Catalogue id | `anti-piracy-command-center` |
| Category | Legal, Operations |
| Scope | Enterprise |
| Autonomy | Guided |
| Accuracy (as listed) | 95% |
| Access link in the platform | `/agents/anti-piracy-command-center/console` |
| Console route | `/agents/anti-piracy-command-center/console` |

## Capabilities (from the catalogue)

- Multi-connector piracy discovery (Telegram, web, marketplace, cloud storage)
- SHA-256 hash-verified evidence vault with chain of custody
- 4-gate case validation: rights, evidence, legal, risk
- Legal takedown notice drafting, approval, and dispatch
- Reappearance monitoring with automatic case reopening
- Role-based dashboards for 6 personas via RBAC

## Sub-agents (from the catalogue)

- **Discovery Connector** — Surfaces infringing content findings across monitored platforms.
- **Investigation Analyst** — Reviews and confirms infringement before a case is opened.
- **Radar Monitor** — Watches closed cases for pirated content reappearing after takedown.

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/anti-piracy-command-center/` | Screens and layouts (Next.js App Router routes). | 24 |
| `app/src/lib/anti-piracy/` | Agent logic, data and helpers. | 45 |
| `app/public/anti-piracy/favicon.svg` | Public asset. | 1 |
| `app/public/anti-piracy/kpmg-logo.svg` | Public asset. | 1 |
| `app/public/anti-piracy/schand-logo.png` | Public asset. | 1 |
| `app/public/anti-piracy/datasets/schand-q3-catalogue.csv` | Public asset. | 1 |
| `app/public/anti-piracy/datasets/schand-q4-catalogue.csv` | Public asset. | 1 |

## Notes

- The console pages are under `app/src/app/agents/anti-piracy-command-center/console/`.
- The same prototype as a separate standalone app is in `../app/` of this folder.
