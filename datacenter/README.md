# Datacenter / EAiQ agent

This folder holds the Datacenter (EAiQ) agent code. It comes from the vendor packs
dated 10 November 2026 and from the `datcenter-main` ZIP.

## Start here

1. Read [`docs/00-READ-ME-FIRST.md`](docs/00-READ-ME-FIRST.md). It describes the
   app, its main screens, what works today, what is not built, and the two rules
   that changes must not break.
2. For access control, roles, the audit trail, model use policy and the knowledge
   graph, read [`app/docs/PLATFORM.md`](app/docs/PLATFORM.md).
3. To run the app, see the "Running the application" section in
   `docs/00-READ-ME-FIRST.md` (Node 20+, `npm install`, `npm run dev`, port 3004).

## Folder layout

| Path | What it is |
|---|---|
| `app/` | The current application code, from `EAIQ-vendor-pack-2026-11-10/code/datcenter-main/`. It has the EAi screens, the command centre, the ontology browser and the shared widget library. |
| `ontology/` | The data centre and real estate ontology in three formats: `.xlsx` (read and review), `.ttl` (OWL Turtle) and `.json` (for code). |
| `docs/00-READ-ME-FIRST.md` | The vendor pack guide. |
| `snapshot-datcenter-main/` | An earlier copy of the app from `datcenter-main.zip`. It is kept for reference. It differs from `app/` in 73 files and has some files that `app/` does not have (for example brand logos, `lib/anthropicServer.js`, `lib/claude-api.js` and the demo video). |

The `EAIQ-code-pack-2026-11-10` ZIP is not copied here. Its application code is
byte-for-byte the same as the code in the vendor pack; the vendor pack adds the
ontology files.

## Where the code lives in `app/`

- `app/app/` — Next.js routes. `/eai` holds the EAi screens, `/command-center` holds
  the command centre, and `/api` holds the server routes.
- `app/components/` — React components, including `eai/widgets/` and
  `command-center/`.
- `app/lib/` — engines and helpers (facility graph, nexus engine, auth, wiki,
  usage and so on).
- `app/services/` — data services.
- `app/data/` — bundled demonstration dataset used when no live source is connected.
- `app/supabase/` — database schema.
- `app/scripts/` — dataset and migration scripts.

## Notes

- There is no `.env` file in the packs and no credentials. `app/.env.example` lists
  every variable the app reads, with empty values. Never commit `.env.local`.
- The app runs with no environment variables. Every screen falls back to the bundled
  dataset in `app/data/`.
- Two rules from the vendor READ-ME-FIRST:
  1. The platform is read-only toward operational technology (BMS, EPMS, SCADA and
     life-safety systems). Creating a ticket in an ITSM tool is the one permitted
     write.
  2. Deterministic engines compute the numbers. The model only explains them and
     cites where each number came from.
