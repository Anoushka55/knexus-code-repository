# Anti-Piracy agent

This folder holds the Anti-Piracy agent code in two parts:

- **`app/`** is the "S. Chand Anti-Piracy Command Center" from `antipiracy-main.zip`.
- **`knexus-console/`** is the same prototype as ported into the KNexus platform
  (`knexus/`). Read [`knexus-console/README.md`](knexus-console/README.md) for its file map.

The prototype is an IP protection and enforcement app with a closed-loop workflow:

> Discover → Investigate → Validate → Evidence → Legal approval → Enforce → Track →
> Escalate → Monitor → Reappearance → Reopen → Close → Learn

## Start here

1. Read [`app/README.md`](app/README.md). It covers the product overview, the tech
   stack, local setup, demo users, the signature demo path, and what is mocked and
   what is real.
2. Read [`app/docs/ARCHITECTURE.md`](app/docs/ARCHITECTURE.md) for the workflow
   engine, the four-gate validation, the connector framework and the reappearance
   loop.
3. Read [`app/docs/design.md`](app/docs/design.md) for the design notes.

## Folder layout

| Path | What it is |
|---|---|
| `app/app/(app)/` | Screens: overview, discovery, investigations, cases, catalogue, entities, evidence, legal, notices, enforcement, radar, analytics, reports, audit, administration, configuration, llm-probing and architecture. |
| `app/app/api/[...slug]/` | API routes. |
| `app/components/` | Layout shell, KBot assistant and shared components. |
| `app/lib/` | Domain logic: workflow, AI mock, connectors, SLA, analytics, RBAC, auth, store, notice templates, LLM probe and more. |
| `app/data/` | Seed datasets and LLM probe data. |
| `app/tests/` | Vitest tests. |

## Run the app

```bash
cd app
npm install
cp .env.example .env.local
npm run dev       # http://localhost:3000
```

Other commands: `npm test`, `npm run build`. The demo login details are in
`app/README.md`.

## Notes

- The prototype uses synthetic data and mock connectors. It does no live scraping,
  no real notice filing and no production AI calls.
- AI may classify, score, draft notices and recommend routes. A person must approve
  rights, approve legal action, send notices and close high-risk cases.
- There are no real credentials in this folder. Only `app/.env.example` exists, with
  empty values.
