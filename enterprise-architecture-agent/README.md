# Enterprise Architecture

Analyse and optimise your enterprise architecture by mapping capabilities, identifying redundancies, and generating actionable modernisation roadmaps.

| Field | Value |
|---|---|
| Catalogue id | `enterprise-architecture-agent` |
| Category | IT, Operations |
| Scope | Process |
| Autonomy | Guided |
| Accuracy (as listed) | 94% |
| Access link in the platform | `/agents/enterprise-architecture-agent/console` |
| Console route | `/agents/enterprise-architecture-agent/console` |

## Capabilities (from the catalogue)

- Capability mapping across business and IT domains
- Technology redundancy detection
- Modernisation roadmap generation
- Architecture gap analysis

## Code in this folder

This is a cut-out of the agent from the KNexus platform (`knexus/app`). Files keep the same paths as in the platform, so `@/...` imports point to the same place. It is not a separate runnable app; to run it, use the full platform in `knexus/app`.

| Path | What it is | Files |
|---|---|---|
| `app/src/app/agents/enterprise-architecture-agent/` | Screens and layouts (Next.js App Router routes). | 15 |
| `app/src/app/api/enterprise-architecture/` | API routes for this agent. | 11 |
| `app/src/components/enterprise-architecture/` | UI components used by this agent. | 1 |
| `app/src/lib/enterprise-architecture/` | Agent logic, data and helpers. | 20 |

## Notes

- The catalogue entry in the platform is in `knexus/app/src/data/agents.ts` (search for `id: "enterprise-architecture-agent"`).
- Shared platform files (layout, login, styles) are not copied here. Read them in `knexus/app`.
