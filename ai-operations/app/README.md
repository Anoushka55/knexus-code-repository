# AI Operations Control Tower

**AI-powered Service Assurance & Autonomous Operations**

An enterprise AIOps console for managed telecom and IT services, demonstrating the path from
raw operational signal to autonomous, closed-loop action:

> Discover → Map → Observe → Correlate → Predict → Simulate → Act → Update

The environment runs on anonymized, representative client operational data across five
operational domains: enterprise connectivity, cloud, communication, managed infrastructure and
cybersecurity. A CMDB and relationship graph sit underneath all of it: business impact, change
correlation, asset risk and the network digital twin are all computed by traversing the same
topology rather than hand-typed per screen.

---

## Running it

```bash
npm install
npm run dev          # http://localhost:5173
```

Sign in with any credentials (or **Continue with SSO**) to reach the Control Tower.

Other scripts:

| Command                  | Purpose                                               |
| ------------------------ | ----------------------------------------------------- |
| `npm run build`          | Production build                                      |
| `npm run lint`           | ESLint + Prettier check                               |
| `npm run export:dataset` | Regenerate the operational data extract in `dataset/` |

---

## The three operational scenarios

The dataset is built around three coherent, internally consistent stories.

### 1. SD-WAN degradation — `INC-4417`

Packet loss, latency, jitter, interface errors and WAN utilisation all rise together on the
**primary** path of `WAN-EDGE-MUM-07` at `Mumbai-01`, while the secondary path at `Mumbai-05`
stays flat. That signature is what distinguishes circuit degradation from congestion.

|                     |                                                              |
| ------------------- | ------------------------------------------------------------ |
| Correlation         | 23 events → 5 alerts → 1 problem                             |
| Probable root cause | Primary WAN path degradation                                 |
| AI confidence       | 93%                                                          |
| Business impact     | 3 enterprise services approaching SLA threshold, 1,840 users |
| Recommended action  | Fail over critical traffic to the secondary WAN path         |
| Prediction          | `PRD-01` — 87% probability, 42 minutes to impact             |
| Playbook            | `PB-01` WAN Degradation Response                             |

### 2. Cloud capacity saturation — `INC-4420`

CPU, memory, request queue depth and application response time climb together on
`CLD-NODE-PUN-04` while its peer node carries materially less load. Identified before
customer-visible failure.

Correlation: 14 events → 4 alerts. Confidence 91%. Prediction `PRD-02` at 84%, 71 minutes out.
Recommended action: scale the compute tier and rebalance the workload.

### 3. Coordinated security anomaly — `INC-4418`

Authentication failures, firewall blocks and endpoint anomalies rise in step at `Delhi-04`.

Correlation: 18 events → 4 alerts. Confidence 88%. Prediction `PRD-03` at 76%, 25 minutes out.
Recommended action: isolate `EP-DEL-2291` and escalate the correlated case to the SOC.

---

## Screens

Grouped the way the sidebar presents them — in lifecycle order.

| Screen | What it shows |
|---|---|
| **Discovery** | Source tiles (SNMP, NetFlow, LLDP/CDP, SSH, vCenter, cloud API, endpoint agent, syslog), run history with a live progress bar, and CMDB reconciliation (matched / drifted / unmanaged / stale) |
| **Service Map** | Customer → business service → application/workload → network & transport → edge & security → site, derived from the CMDB graph with a live health overlay, blast-radius highlighting and a `focus=<problem>` deep link |
| **Asset Inventory** | Hardware, licences, lifecycle timeline and a risk ranking for every physical/licensed CI — warranty, support, firmware and known issues |
| **Control Tower** | KPI layer (including CMDB coverage, unmanaged devices, assets past end of support, single points of failure, integrations healthy), the Discover→Update narrative against live numbers, AI layer above five domains, active problems, live event stream, root causes, estate & topology, asset risk, outbound activity, SLA risk, predictions, automation status, maturity ladder |
| **Problems & Incidents** | Full problem register with filters on severity, domain, service, status and SLA risk. Row opens the drawer |
| **Correlation Explorer** | The L1→L7 hierarchy, the events→alerts→problem→action funnel, a signal convergence diagram with change markers, topology evidence for correlated symptoms, and the AI summary |
| **Service Journeys** | Five enterprise journeys with health, problems, SLA position, predictions, recommendations and drill-down paths that link into the Service Map |
| **Changes** | The last 7 days and next 24 hours of change activity, filterable by state, risk, site and incident linkage |
| **Predictive AI** | Detect → Predict → Explain → Recommend, with contributing telemetry per prediction and a "Simulate in Digital Twin" link |
| **Digital Twin** | A calculated topology/capacity model (not packet-level emulation): failure simulation with preset scenarios, capacity what-if with growth and added users, single points of failure, and a pre-check for every recommended action |
| **Agentic Playbooks** | Trigger → AI Diagnosis → Recommended Action → Digital Twin pre-check → Approval (Change Request) → Execution → Verification (CMDB write-back), advanced interactively |
| **Remediation History** | Past recommendations, approvals, actions and verifications — the evidence base behind today's recommendations |
| **Operations Copilot** | Deterministic operational assistant reading the same dataset the console renders, including blast radius, change correlation, asset risk, single points of failure and capacity what-if questions |
| **Integrations** | Connector status, an animated inbound→platform→outbound data-flow diagram, field mappings, activity log and outbound activity feed |
| **Reports & Insights** | Service assurance summary generated from the current dataset |
| **Settings** | Environment, demo controls, data sources, estate scope, metric thresholds, integrations summary |

### The problem drawer

Opening any problem answers the operational story end to end: what happened, what signals were
correlated, the probable root cause and why, which service is affected, which customers and
sites, the SLA and business impact, what is recommended, and whether it can be automated.

---

## Demo Mode and the live simulation

Both controls sit in the header.

**Demo Mode** exposes three scenario filters — SD-WAN Degradation, Cloud Capacity Prediction,
Security Anomaly. Selecting one focuses the relevant data across the Control Tower, Problems,
Correlation Explorer, Predictive, Playbooks and the Copilot without hiding the rest of the
estate.

**Live Operations Simulation** advances a deterministic event timeline: one simulated minute
every four seconds. Telemetry moves gradually, scheduled events surface as new alerts, problem
counts and predictions update. Click the indicator to pause or resume; Settings has a reset.

The simulation is a pure function of elapsed simulated minutes — no `Math.random`, no timers
driving values, no network. The same operational story plays out identically on every run.

---

## Architecture

Frontend-only. No backend, no WebSockets, no external APIs, no AI service calls.

```
src/lib/aiops/          Centralized operational data model
  types.ts              Entity definitions
  catalog.ts            Domains, services, journeys, customers, sites, devices, metrics
  telemetry.ts          Deterministic time-series generation (seeded, pure)
  events.ts             Events and alert grouping, derived from telemetry
  cmdb.ts               Configuration items and typed relationships (the CMDB graph)
  graph.ts              Pure traversal over the CMDB: blast radius, shared upstream, SPOFs
  problems.ts           Correlated problems; impact computed from the graph, not hand-typed
  assets.ts             Asset lifecycle, warranty, support, licences, asset risk scoring
  discovery.ts          Discovery sources, run history, CMDB reconciliation
  changes.ts            Change records and graph-scoped change correlation
  integrations.ts       Simulated connector catalogue and live sync/activity state
  itsm.ts               ITSM tickets, change requests, notifications, CMDB write-back
  twin.ts               Network digital twin: failure/capacity simulation, SPOFs, pre-checks
  predictions.ts        Predictions, playbooks, the maturity ladder
  index.ts              Derived views: service/domain/journey health, KPIs, scenarios
  agent.ts              Deterministic copilot intent matching over the dataset
  session.tsx           Live simulation clock, Demo Mode and scenario focus

src/components/aiops/   Card, Pill, SeverityBadge, Gauge, Sparkline, Donut, Tooltip,
                        MetricChart, ConfidenceBar, BarList, correlation chain and funnel,
                        maturity ladder, problem drawer, topology-canvas (shared SVG
                        topology renderer used by the Service Map and the Digital Twin)

src/routes/             One file per screen
```

Everything on screen derives from `src/lib/aiops`. No page holds its own numbers, which is why
the same incident IDs, event counts, confidences and SLA positions appear consistently
everywhere.

### Determinism

Telemetry values come from `valueAt(seriesSpec, minutesAgo)` — a baseline, an eased degradation
ramp, and a hash-based wobble seeded per series. Events are placed at fixed offsets against
those series, so an event's value always matches the chart it came from.

---

## The operational data extract

`npm run export:dataset` writes `dataset/` — 24 CSV sheets that assemble into
`AI_Operations_Client_Telemetry.xlsx`:

`Service_Inventory` · `Customers` · `Sites` · `Telemetry` · `Events` · `Incidents` ·
`SLA_Metrics` · `Predictions` · `Remediation_History` · `CMDB_CIs` · `CI_Relationships` ·
`Asset_Register` · `Software_Licences` · `Discovery_Runs` · `Reconciliation` · `Changes` ·
`Change_Correlations` · `Integrations` · `ITSM_Tickets` · `Change_Requests` · `Notifications` ·
`CMDB_Updates` · `Twin_Single_Points_Of_Failure` · `Twin_Precheck_Results`

Roughly 2,500 rows, dominated by timestamped telemetry. Identifiers match the application
exactly. `dataset/README.md` covers assembly into a workbook and lists the key identifiers for
every new scenario (`CHG-7731`, `CHG-7702`, `CHG-7745`, `EP-DEL-2291`, the twin's calibrated
single points of failure).

The frontend does **not** read these files. The runtime data model is the source of truth and
the spreadsheet is a projection of it, so the two cannot drift apart.

---

## Positioning and honesty constraints

This is an existing enterprise AI Operations platform demonstrated on anonymized,
representative client operational data, then contextualized for the audience in the room. It is
deliberately explicit about what is and is not real:

- Data is anonymized/representative client operational data. It is not any customer's
  production data, and no real customer is named. Asset manufacturer and model fields use
  generic category labels (for example "Branch edge router vendor A"), never real vendor brands.
- Correlation, reasoning and predictions are produced by deterministic logic over the dataset,
  presented the way the platform surfaces them in service. No model is trained or executed in
  the browser.
- Discovery, the Integrations Hub, every ITSM ticket/change request/notification/CMDB
  write-back, and the Digital Twin are all **simulated over the CMDB model** — no real SNMP,
  NetFlow, vCenter, ServiceNow, Teams, Slack or PagerDuty connection exists, and nothing here
  changes real infrastructure. Every such surface carries a "Simulated" label.
- The Digital Twin is a calculated topology, capacity and redundancy model built from the CMDB
  graph and live telemetry — **not packet-level network emulation**. It answers "what would
  happen" from the same data the rest of the console renders, not by running a network simulator.
- All execution is **simulated** and labelled as such. No infrastructure is changed.
- The maturity ladder demonstrates stages 1–6. **Learn** is shown as the next step, not a claim
  about a training loop running here.

---

## Suggested eight-minute walkthrough

| Time | Screen | Point |
|---|---|---|
| 0:00 | Discovery | CMDB coverage, source tiles, and `EP-DEL-2291` surfacing as "Discovered, not in CMDB" |
| 0:45 | Service Map | Customer → service → infrastructure → site dependencies, live health overlay |
| 1:30 | Problems → `INC-4417` | Drawer: computed impact (not hand-typed), the firmware contributing factor from the asset record, and the failed change `CHG-7702` |
| 2:30 | Service Map, focused | `?focus=INC-4417` draws the blast radius across the affected services and customers |
| 3:15 | Predictive AI | `WAN-EDGE-MUM-07`, 87% probability, 42 minutes to impact → "Simulate in Digital Twin" |
| 4:00 | Digital Twin | Primary WAN path fails → failover succeeds at ~78%; add 20% growth → ~95%, critical, no headroom |
| 5:00 | Operations Copilot | "What's the blast radius if WAN-EDGE-MUM-07 fails?", then the scripted SD-WAN sequence: "Why is SD-WAN health declining in Mumbai?" → "What do you recommend?" → "Execute it." → verification |
| 6:00 | Agentic Playbooks | Digital Twin pre-check → Change Request → Execution → CMDB write-back → ticket resolved |
| 7:00 | Integrations Hub and Asset Inventory | The data-flow diagram and connector health, then the Risk tab ranking `WAN-EDGE-MUM-07` and `CLD-NODE-PUN-04` |
| 7:45 | Close | "From systems that monitor, to systems that know the estate, simulate the change and act through your tools." |

---

## Development

You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```bash
npm install
npm run dev
```

### Design language

Flat, dense, enterprise. Navy `#00338D`, blue `#005EB8`, teal `#00B0A0`, crimson `#C8102E`,
amber `#E87722`, white card surfaces on a `#F0F2F5` page, `#D8DCE3` borders, Inter/Segoe UI. No
gradients or shadows — depth comes from 1px borders and background tone.

This project was built with [Lovable](https://lovable.dev) and can be continued in the
[Lovable editor](https://lovable.dev/projects/95ae2345-c02e-4452-9fa3-084fe7212312).
