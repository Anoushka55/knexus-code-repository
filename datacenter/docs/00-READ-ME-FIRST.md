# EAIQ vendor pack — 10 November 2026

Two things are in here: the running application code, and the asset ontology that the
next build phase is modelled against. Read this file first; it says what each part is,
what works today, and what is deliberately not built yet.

---

## 1. What is in the zip

```
code/datcenter-main/     the Next.js application (EAI screens + command centre)
ontology/                the data centre and real estate ontology, three formats
00-READ-ME-FIRST.md      this file
```

`node_modules`, `.next` build output and git history are excluded. There is no
`.env` file in the pack and no credentials of any kind — `code/datcenter-main/.env.example`
lists every variable the application reads, with empty values. The demo fallback
video (`demo/nexus-demo-fallback.webm`, 7.8 MB) was removed to keep the attachment
small; ask us if you want it.

---

## 2. Running the application

```
cd code/datcenter-main
npm install
cp .env.example .env.local      # fill in only what you need; see note below
npm run dev                     # serves on http://localhost:3004
```

Node 20 or later. Next.js 15, React 19, Tailwind.

**It runs with no environment variables at all.** Every screen falls back to the
bundled demonstration dataset in `data/`, so you can start work immediately without
Supabase, a model key or any other account. Variables are only needed for:

| Variable group | Turns on |
|---|---|
| `NEXT_PUBLIC_SUPABASE_*`, `SUPABASE_SERVICE_ROLE_KEY` | sign-in, roles, audit trail, persistence |
| `LLM_*` | the copilot and the written briefs (without it, briefs use templates) |
| `AUTH_REQUIRED`, `NEXT_PUBLIC_SSO_ONLY` | closing the application to signed-in users only |
| `VOYAGE_API_KEY`, `TAVILY_API_KEY`, `EXA_API_KEY` | embeddings and external lookups |

`docs/PLATFORM.md` in the code folder covers access control, roles, the audit trail,
the model-use policy and the knowledge graph. It is the one document to read before
changing anything in `lib/auth` or `lib/nexus`.

Useful scripts: `npm run test:nexus` runs the engine unit tests;
`npm run import:dataset` and `npm run extend:dataset` rebuild the demonstration data.

---

## 3. The command centre — `/command-center`

Eleven routes under `app/command-center/`, with shared components in
`components/command-center/`.

| Route | What it does |
|---|---|
| `/command-center` | portfolio overview: KPI strip, health map, infrastructure matrix, AI operations feed |
| `/command-center/portfolio` | site-by-site portfolio view |
| `/command-center/capacity-simulation` | capacity what-if against the facility model |
| `/command-center/predictive` | predictive maintenance and early-warning signals |
| `/command-center/switchover` | switchover planning |
| `/command-center/site-risk` | site risk, hazard and exposure |
| `/command-center/water` | water use and effectiveness |
| `/command-center/esg` | emissions and sustainability reporting |
| `/command-center/clean-energy` | on-site generation and clean energy sourcing |
| `/command-center/compliance` | obligations and compliance state |
| `/command-center/audit` | audit trail and model spend (partner and admin roles only) |

Shared components worth knowing: `CCLayout`, `KPIStrip`, `PortfolioHealthMap`,
`InfrastructureHealthMatrix`, `CapacityUtilization`, `IncidentCommandCenter`,
`TenantSlaPanel`, `SustainabilityIntel`, `AICopilotPanel`, `ContextPanel`.

---

## 4. The EAI screens — `/eai`

Thirteen routes under `app/eai/`, with the shell, side panels and a widget library in
`components/eai/`. This is the larger of the two areas (about 10,700 lines of routes
against 1,500 for the command centre).

| Route | What it does |
|---|---|
| `/eai` | landing and navigation shell |
| `/eai/global-portfolio` | whole-estate portfolio view, resolves EAI facilities to data centres |
| `/eai/asset-lifecycle` | asset lifecycle and refresh |
| `/eai/operations-hub` | operations, incidents and work |
| `/eai/intelligence-center` | insight and analysis surface |
| `/eai/real-estate-explorer` | campus site plan, building floor stack, floor schematic, rack elevation |
| `/eai/supply-chain` | supplier, lead time and delivery exposure |
| `/eai/finops-esg` | cost, energy, water and carbon |
| `/eai/risk-signals` | external and internal risk signals |
| `/eai/integration-hub` | source system inventory and integration map |
| `/eai/reports-analytics` | reporting and export |
| `/eai/administration` | administration |
| `/eai/administration/data-import` | spreadsheet and file import |

The widget library in `components/eai/widgets/` has roughly forty reusable pieces
(KPI cards, trend and forecast charts, donut and gauge, data tables, Leaflet maps,
risk heatmaps, flow pipelines, detail drawers, steppers, filter and date popovers).
**Please build new screens from these rather than adding another chart library.**

There is also an ontology browser at `app/ontology/page.jsx` and a scenarios page at
`app/scenarios/page.jsx`, both early.

---

## 5. What works today, and what does not

Being direct about this, because it decides where the effort goes.

**Working on real logic:** the facility graph and power and cooling chains, capacity
and headroom computation, predictive and thermal engines, SLA clocks, the audit trail,
roles and permissions, the prompt policy and model cost telemetry, file and spreadsheet
import, and the widget library.

**Working on a bundled demonstration dataset, not live data:** most EAI screens read
from `data/eai*Mock.js` and `data/command-center-mock.js`, or from API routes that read
the same files. The screens are real, the numbers behind them are seeded.

**Not built:** the connector layer. Nothing reads from a live BMS, power monitoring
system, DCIM, CMDB, hypervisor, cloud billing account or ITSM instance. This is the
single largest gap and everything above it is limited by it.

**Also not built:** the twin and simulation mechanics and the experience and learning
layer described in the ontology (see section 6). The capacity simulation page is a
first cut, not the simulator in the ontology.

**Two rules that must not be broken in anything you add:**

1. **Read-only toward operational technology.** The platform never writes to a BMS,
   EPMS, SCADA or any life-safety system. Creating a ticket in an ITSM tool is the one
   permitted write. A twin or an agent may propose a setpoint change; a person applies it.
2. **Deterministic engines compute, the model only explains.** No figure shown to a user
   may originate from a language model. Numbers come from code; the model puts them into
   sentences and cites where each came from.

---

## 6. The ontology

Three formats of the same content in `ontology/`:

- `datacentre-realestate-ontology.xlsx` — fourteen sheets, the version to read and review
- `datacentre-realestate-ontology.ttl` — OWL Turtle, parses to about 13,700 triples
- `datacentre-realestate-ontology.json` — the same content for code

It covers 767 classes across 27 domains and 355 relationships (each with an inverse,
a domain, a range and a cardinality), plus 291 typed attributes, 67 enumerations,
147 metrics with formulas, 54 canonical traversal paths and 132 inference and
constraint rules.

Sheets to start with:

| Sheet | Why |
|---|---|
| `README` | counts and how the workbook is organised |
| `Domains` | the 27 domains and how many classes each holds |
| `Classes` | every node type, its parent, definition and key attributes |
| `Relationships` | every edge type with inverse, domain, range, cardinality |
| `Paths` | 54 canonical questions and the traversal that answers each |
| `Rules` | the inference and constraint rules, including the governance ones |
| `Metrics` | 147 metrics with their formulas and input classes |

**Please read this as a reference model, not as a build backlog.** It is the target
vocabulary for the platform over several phases, and it deliberately models more than
phase one will implement. Every class and relationship carries a **DCIQ today** column
marked `yes`, `partial` or `no`, which shows what the current code already represents.
Use that column to see the gap; do not price the whole thing.

The phase one subset will be confirmed in the statement of work. Our current intent is
the connector layer, the five-layer asset graph, and the classes marked `yes` or
`partial` moved onto that shared graph.

---

## 7. Questions we would like answered

1. Whether you will extend this code base directly or wrap it — and if you extend it,
   confirm you are comfortable with Next.js 15, React 19 and the existing widget library.
2. Your view on the connector layer: which source systems you have built against before,
   and your preferred pattern for read-only ingestion with provenance on every record.
3. Anything in the ontology you think is wrong or missing for a data centre and real
   estate estate. Challenge it now rather than after the statement of work.
4. What else you need from us to scope the work.

Contact details and the test plan follow separately.
