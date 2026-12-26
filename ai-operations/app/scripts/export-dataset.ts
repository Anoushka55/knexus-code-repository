/**
 * Exports the centralized operational data model as a set of CSV sheets that
 * assemble into AI_Operations_Client_Telemetry.xlsx.
 *
 * The frontend does NOT read these files. The runtime data model in
 * src/lib/aiops is the single source of truth; this script is a projection of
 * it, so the spreadsheet and the application always agree.
 *
 * Run with:  npm run export:dataset
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import {
  customers,
  devices,
  domainById,
  journeyById,
  metricById,
  services,
  serviceName,
  sites,
} from "../src/lib/aiops/catalog";
import { seriesSpecs, valueAt, WINDOW_MINUTES, SAMPLE_MINUTES } from "../src/lib/aiops/telemetry";
import { buildAlerts, buildEvents } from "../src/lib/aiops/events";
import {
  actionById,
  alertCountOf,
  getProblems,
  recommendedActions,
  remediationHistory,
} from "../src/lib/aiops/problems";
import { predictions, playbooks } from "../src/lib/aiops/predictions";
import { serviceHealth } from "../src/lib/aiops/index";
import { cis, relationships } from "../src/lib/aiops/cmdb";
import {
  assets,
  licenceUtilisation,
  warrantyStatus,
  daysToEndOfSupport,
} from "../src/lib/aiops/assets";
import { buildRuns, reconciliation, sourceById } from "../src/lib/aiops/discovery";
import { changeRecords, correlateChanges } from "../src/lib/aiops/changes";
import { getIntegrations } from "../src/lib/aiops/integrations";
import {
  getTickets,
  changeRequests,
  getNotifications,
  cmdbUpdatesByPlaybook,
} from "../src/lib/aiops/itsm";
import { singlePointsOfFailure, preCheck } from "../src/lib/aiops/twin";

/**
 * Fixed export anchor so the workbook is byte-for-byte reproducible.
 * All timestamps are IST, matching the operating region of the estate.
 */
const BASE_ISO = "2026-08-28T14:00:00+05:30";
const BASE_MS = new Date(BASE_ISO).getTime();

const stamp = (minutesAgo: number) => {
  const d = new Date(BASE_MS - minutesAgo * 60_000);
  // "2026-08-28 13:42:00 IST" — readable in Excel without locale surprises.
  const iso = new Date(d.getTime() + 5.5 * 3600_000).toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 19)}`;
};

/* CSV helpers */

function cell(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function csv(headers: string[], rows: unknown[][]): string {
  return [headers.join(","), ...rows.map((r) => r.map(cell).join(","))].join("\r\n") + "\r\n";
}

/* Sheets */

const sheets: { name: string; content: string; rows: number }[] = [];

function sheet(name: string, headers: string[], rows: unknown[][]) {
  sheets.push({ name, content: csv(headers, rows), rows: rows.length });
}

/* 1. Service_Inventory */
sheet(
  "Service_Inventory",
  [
    "service_id",
    "service_name",
    "domain",
    "service_journey",
    "sla_target",
    "criticality",
    "components",
  ],
  services.map((s) => [
    s.id,
    s.name,
    domainById[s.domainId]?.name,
    journeyById[s.journeyId]?.name,
    s.slaTarget,
    s.criticality,
    devices
      .filter((d) => d.serviceId === s.id)
      .map((d) => d.id)
      .join(" | "),
  ]),
);

/* 2. Customers */
sheet(
  "Customers",
  ["customer_id", "customer_name", "segment", "contracted_sla", "sites", "subscribed_services"],
  customers.map((c) => [
    c.id,
    c.name,
    c.segment,
    c.contractedSla,
    c.siteIds.join(" | "),
    c.serviceIds.map(serviceName).join(" | "),
  ]),
);

/* 3. Sites */
sheet(
  "Sites",
  ["site_id", "site_name", "city", "region", "customers", "components"],
  sites.map((s) => [
    s.id,
    s.name,
    s.city,
    s.region,
    s.customerIds.join(" | "),
    devices
      .filter((d) => d.siteId === s.id)
      .map((d) => d.id)
      .join(" | "),
  ]),
);

/* 4. Telemetry */
const telemetryRows: unknown[][] = [];
for (const spec of seriesSpecs) {
  const def = metricById[spec.metric];
  for (let t = WINDOW_MINUTES; t >= 0; t -= SAMPLE_MINUTES) {
    const v = valueAt(spec, t);
    telemetryRows.push([
      stamp(t),
      spec.id,
      spec.deviceId,
      spec.serviceId,
      serviceName(spec.serviceId),
      spec.siteId,
      spec.metric,
      def?.label,
      v.toFixed(def?.precision ?? 2),
      def?.unit,
      def?.warn,
      def?.critical,
      v >= (def?.critical ?? Infinity)
        ? "critical"
        : v >= (def?.warn ?? Infinity)
          ? "warning"
          : "normal",
      spec.scenarioId ?? "",
    ]);
  }
}
sheet(
  "Telemetry",
  [
    "timestamp",
    "series_id",
    "device_id",
    "service_id",
    "service_name",
    "site_id",
    "metric",
    "metric_label",
    "value",
    "unit",
    "threshold_warning",
    "threshold_critical",
    "state",
    "scenario",
  ],
  telemetryRows,
);

/* 5. Events */
const events = buildEvents(0);
const alerts = buildAlerts(0);
const alertIndex = new Map(alerts.map((a) => [a.id, a]));
sheet(
  "Events",
  [
    "event_id",
    "timestamp",
    "severity",
    "device_id",
    "service_id",
    "service_name",
    "site_id",
    "metric",
    "value",
    "message",
    "alert_id",
    "alert_title",
    "incident_id",
    "scenario",
  ],
  events.map((e) => [
    e.id,
    stamp(e.minutesAgo),
    e.severity,
    e.deviceId,
    e.serviceId,
    serviceName(e.serviceId),
    e.siteId,
    e.metric,
    e.value,
    e.message,
    e.alertId ?? "",
    e.alertId ? (alertIndex.get(e.alertId)?.title ?? "") : "",
    e.alertId ? (alertIndex.get(e.alertId)?.problemId ?? "") : "",
    e.scenarioId ?? "",
  ]),
);

/* 6. Incidents */
const problems = getProblems(0);
sheet(
  "Incidents",
  [
    "incident_id",
    "title",
    "severity",
    "status",
    "domain",
    "service_id",
    "service_name",
    "site_id",
    "component_id",
    "opened_at",
    "correlated_events",
    "correlated_alerts",
    "correlated_alert_ids",
    "root_cause",
    "ai_confidence_pct",
    "sla_risk",
    "sla_detail",
    "affected_services",
    "affected_customers",
    "users_affected",
    "recommended_action_id",
    "recommended_action",
    "action_automatable",
    "approval_required",
    "impact_method",
    "correlation_basis",
    "linked_changes",
  ],
  problems.map((p) => {
    const a = actionById[p.recommendedActionId];
    const correlatedChanges = correlateChanges(p.id, 0);
    return [
      p.id,
      p.title,
      p.severity,
      p.status,
      domainById[p.domainId]?.name,
      p.serviceId,
      serviceName(p.serviceId),
      p.siteId,
      p.deviceId,
      stamp(p.openedMinutesAgo),
      p.correlatedEventCount,
      alertCountOf(p),
      p.alertIds.join(" | "),
      p.rootCause,
      p.aiConfidence,
      p.slaRisk,
      p.slaDetail,
      p.impact.affectedServiceIds.map(serviceName).join(" | "),
      p.impact.affectedCustomerIds.join(" | "),
      p.impact.usersAffected,
      a?.id,
      a?.title,
      a?.automatable ? "yes" : "no",
      a?.approval === "Required" ? "yes" : "no",
      p.impactDerivation ? p.impactDerivation.method : "recorded",
      p.correlationBasis ? `${p.correlationBasis.kind}: ${p.correlationBasis.explanation}` : "",
      correlatedChanges.map((cc) => `${cc.changeId} (${cc.likelihood})`).join(" | "),
    ];
  }),
);

/* 7. SLA_Metrics */
sheet(
  "SLA_Metrics",
  [
    "service_id",
    "service_name",
    "domain",
    "sla_target",
    "criticality",
    "health_score",
    "status",
    "sla_risk",
    "active_problems",
    "worst_severity",
  ],
  serviceHealth(0).map((h) => {
    const svc = services.find((s) => s.id === h.serviceId);
    return [
      h.serviceId,
      h.name,
      domainById[h.domainId]?.name,
      svc?.slaTarget,
      svc?.criticality,
      h.score,
      h.status,
      h.slaRisk,
      h.activeProblems,
      h.worstSeverity ?? "",
    ];
  }),
);

/* 8. Predictions */
sheet(
  "Predictions",
  [
    "prediction_id",
    "asset",
    "service_id",
    "service_name",
    "site_id",
    "domain",
    "prediction",
    "probability_pct",
    "minutes_to_impact",
    "expected_impact_at",
    "severity_if_unhandled",
    "contributing_signals",
    "ai_explanation",
    "recommended_action",
    "prevented_impact",
  ],
  predictions.map((p) => [
    p.id,
    p.deviceId,
    p.serviceId,
    serviceName(p.serviceId),
    p.siteId,
    domainById[p.domainId]?.name,
    p.headline,
    p.probability,
    p.minutesToImpact,
    stamp(-p.minutesToImpact),
    p.severityIfUnhandled,
    p.contributingSignals.map((s) => `${metricById[s.metric]?.label}: ${s.trend}`).join(" | "),
    p.explanation,
    p.recommendedAction,
    p.preventedImpact,
  ]),
);

/* 9. Remediation_History */
sheet(
  "Remediation_History",
  [
    "record_id",
    "incident_id",
    "recommendation",
    "approval",
    "action",
    "result",
    "verification",
    "minutes_to_verify",
    "completed_at",
    "execution_mode",
  ],
  remediationHistory.map((r) => [
    r.id,
    r.problemId,
    r.recommendation,
    r.approvedBy,
    r.action,
    r.result,
    r.verification,
    r.minutesToVerify,
    stamp(r.completedMinutesAgo),
    r.simulated ? "Simulated" : "Executed",
  ]),
);

/* 10. CMDB_CIs */
sheet(
  "CMDB_CIs",
  [
    "ci_id",
    "name",
    "ci_class",
    "tier",
    "site_id",
    "service_ids",
    "domain",
    "criticality",
    "operational_status",
    "redundancy_group",
    "role",
    "capacity_metric",
    "capacity_total",
    "capacity_used",
    "discovery_source",
    "last_discovered_minutes_ago",
    "tags",
  ],
  cis.map((c) => [
    c.id,
    c.name,
    c.ciClass,
    c.tier,
    c.siteId ?? "",
    c.serviceIds.join(" | "),
    domainById[c.domainId]?.name,
    c.criticality,
    c.operationalStatus,
    c.redundancyGroup ?? "",
    c.role ?? "",
    c.capacity?.metric ?? "",
    c.capacity?.total ?? "",
    c.capacity?.baselineUsed ?? "",
    c.discoverySource ?? "",
    c.lastDiscoveredMinutesAgo ?? "",
    (c.tags ?? []).join(" | "),
  ]),
);

/* 11. CI_Relationships */
sheet(
  "CI_Relationships",
  [
    "rel_id",
    "source_id",
    "target_id",
    "type",
    "link_capacity_mbps",
    "baseline_util_pct",
    "users_served",
    "customer_id",
  ],
  relationships.map((r) => [
    r.id,
    r.sourceId,
    r.targetId,
    r.type,
    r.linkCapacityMbps ?? "",
    r.baselineUtilPct ?? "",
    r.usersServed ?? "",
    r.customerId ?? "",
  ]),
);

/* 12. Asset_Register */
sheet(
  "Asset_Register",
  [
    "asset_tag",
    "ci_id",
    "manufacturer_class",
    "model",
    "serial_number",
    "firmware_version",
    "purchase_date",
    "warranty_end",
    "warranty_status",
    "support_contract_id",
    "support_level",
    "end_of_sale",
    "end_of_support",
    "days_to_end_of_support",
    "lifecycle_state",
    "owner",
    "cost_centre",
    "purchase_cost",
    "annual_support_cost",
    "known_issues",
  ],
  assets.map((a) => [
    a.assetTag,
    a.ciId,
    a.manufacturerClass,
    a.model,
    a.serialNumber,
    a.firmwareVersion,
    a.purchaseDate,
    a.warrantyEnd,
    warrantyStatus(a.ciId),
    a.supportContractId ?? "",
    a.supportLevel ?? "",
    a.endOfSale ?? "",
    a.endOfSupport ?? "",
    daysToEndOfSupport(a.ciId) ?? "",
    a.lifecycleState,
    a.owner,
    a.costCentre,
    a.purchaseCost,
    a.annualSupportCost,
    (a.knownIssues ?? []).map((k) => `${k.summary} (fixed in ${k.fixedIn})`).join(" | "),
  ]),
);

/* 13. Software_Licences */
sheet(
  "Software_Licences",
  [
    "licence_id",
    "product",
    "type",
    "entitled",
    "consumed",
    "utilisation_pct",
    "over_entitled",
    "renewal_date",
    "annual_cost",
    "ci_ids",
  ],
  licenceUtilisation().map((l) => [
    l.id,
    l.product,
    l.type,
    l.entitled,
    l.consumed,
    l.utilisationPct,
    l.overEntitled ? "yes" : "no",
    l.renewalDate,
    l.annualCost,
    l.ciIds.join(" | "),
  ]),
);

/* 14. Discovery_Runs */
sheet(
  "Discovery_Runs",
  [
    "run_id",
    "source_id",
    "source_name",
    "started_at",
    "duration_minutes",
    "status",
    "found",
    "created",
    "updated",
    "unchanged",
    "retired",
  ],
  buildRuns(0).map((r) => [
    r.id,
    r.sourceId,
    sourceById[r.sourceId]?.name ?? r.sourceId,
    stamp(r.startedMinutesAgo),
    r.durationMinutes,
    r.status,
    r.found,
    r.created,
    r.updated,
    r.unchanged,
    r.retired,
  ]),
);

/* 15. Reconciliation */
sheet(
  "Reconciliation",
  [
    "rec_id",
    "kind",
    "ci_id",
    "discovered_id",
    "site_id",
    "detail",
    "first_seen_at",
    "risk",
    "suggested_action",
    "linked_problem_id",
  ],
  reconciliation.map((r) => [
    r.id,
    r.kind,
    r.ciId ?? "",
    r.discoveredId,
    r.siteId,
    r.detail,
    stamp(r.firstSeenMinutesAgo),
    r.risk,
    r.suggestedAction,
    r.linkedProblemId ?? "",
  ]),
);

/* 16. Changes */
sheet(
  "Changes",
  [
    "change_id",
    "title",
    "type",
    "state",
    "ci_ids",
    "site_id",
    "implemented_at",
    "scheduled_in_minutes",
    "requested_by",
    "approved_by",
    "risk",
    "summary",
    "source",
    "linked_problem_id",
  ],
  changeRecords.map((c) => [
    c.id,
    c.title,
    c.type,
    c.state,
    c.ciIds.join(" | "),
    c.siteId,
    c.implementedMinutesAgo !== undefined ? stamp(c.implementedMinutesAgo) : "",
    c.scheduledInMinutes ?? "",
    c.requestedBy,
    c.approvedBy ?? "",
    c.risk,
    c.summary,
    c.source,
    c.linkedProblemId ?? "",
  ]),
);

/* 17. Change_Correlations */
const changeCorrelationRows: unknown[][] = [];
for (const p of problems) {
  for (const cc of correlateChanges(p.id, 0)) {
    changeCorrelationRows.push([
      cc.problemId,
      cc.changeId,
      cc.relation,
      cc.minutesBeforeProblem,
      cc.likelihood,
      cc.reasoning,
    ]);
  }
}
sheet(
  "Change_Correlations",
  ["problem_id", "change_id", "relation", "minutes_before_problem", "likelihood", "reasoning"],
  changeCorrelationRows,
);

/* 18. Integrations */
sheet(
  "Integrations",
  [
    "integration_id",
    "name",
    "category",
    "direction",
    "vendor_label",
    "status",
    "auth_method",
    "last_sync_minutes_ago",
    "records_24h",
    "error_rate_pct",
    "objects",
  ],
  getIntegrations(0).map((i) => [
    i.id,
    i.name,
    i.category,
    i.direction,
    i.vendorLabel,
    i.status,
    i.authMethod,
    i.lastSyncMinutesAgo,
    i.recordsLast24h,
    i.errorRatePct,
    i.objects.join(" | "),
  ]),
);

/* 19. ITSM_Tickets */
sheet(
  "ITSM_Tickets",
  [
    "ticket_id",
    "problem_id",
    "system",
    "created_at",
    "state",
    "assignment_group",
    "cmdb_ci",
    "urgency",
    "impact",
    "last_work_note",
  ],
  getTickets(0).map((t) => [
    t.id,
    t.problemId,
    t.system,
    stamp(t.createdMinutesAgo),
    t.state,
    t.assignmentGroup,
    t.cmdbCi,
    t.urgency,
    t.impact,
    t.workNotes[0]?.text ?? "",
  ]),
);

/* 20. Change_Requests */
sheet(
  "Change_Requests",
  [
    "cr_id",
    "playbook_id",
    "problem_id",
    "type",
    "state",
    "approvers",
    "risk_assessment",
    "backout_plan",
    "twin_pre_check",
  ],
  changeRequests.map((c) => [
    c.id,
    c.playbookId,
    c.problemId,
    c.type,
    c.state,
    c.approvers.map((a) => `${a.name} (${a.role})`).join(" | "),
    c.riskAssessment,
    c.backoutPlan,
    c.twinPreCheck ?? "",
  ]),
);

/* 21. Notifications */
sheet(
  "Notifications",
  ["notification_id", "channel", "target", "minutes_ago", "problem_id", "text"],
  getNotifications(0).map((n) => [
    n.id,
    n.channel,
    n.target,
    stamp(n.minutesAgo),
    n.problemId ?? "",
    n.text,
  ]),
);

/* 22. CMDB_Updates */
const cmdbUpdateRows: unknown[][] = [];
for (const [playbookId, updates] of Object.entries(cmdbUpdatesByPlaybook)) {
  for (const u of updates) {
    cmdbUpdateRows.push([
      u.id,
      playbookId,
      u.ciId,
      u.field,
      u.from,
      u.to,
      stamp(u.minutesAgo),
      u.source,
    ]);
  }
}
sheet(
  "CMDB_Updates",
  ["update_id", "playbook_id", "ci_id", "field", "from_value", "to_value", "at", "source"],
  cmdbUpdateRows,
);

/* 23. Twin_Single_Points_Of_Failure */
sheet(
  "Twin_Single_Points_Of_Failure",
  ["ci_id", "ci_class", "site_id", "services", "customers", "users_affected", "recommendation"],
  singlePointsOfFailure().map((s) => {
    const ci = cis.find((c) => c.id === s.ciId);
    return [
      s.ciId,
      ci?.ciClass ?? "",
      ci?.siteId ?? "",
      s.impactedServiceIds.join(" | "),
      s.impactedCustomerIds.join(" | "),
      s.usersAffected,
      s.recommendation,
    ];
  }),
);

/* 24. Twin_Precheck_Results */
sheet(
  "Twin_Precheck_Results",
  ["action_id", "action_title", "verdict", "findings"],
  recommendedActions.map((a) => {
    const pc = preCheck(a.id);
    return [a.id, a.title, pc.verdict, pc.findings.join(" | ")];
  }),
);

/* Write everything out */

const outDir = join(process.cwd(), "dataset");
mkdirSync(outDir, { recursive: true });

for (const s of sheets) {
  writeFileSync(join(outDir, `${s.name}.csv`), s.content, "utf8");
}

const readme = `# AI_Operations_Client_Telemetry

Operational data extract underlying the AI Operations Control Tower demonstration.
Anonymized, representative client operational data. No real customer information.

Generated by \`npm run export:dataset\` from the same data model the application
runs on (\`src/lib/aiops\`). The frontend does not read these files; they are an
export of the model, not its source.

Export anchor: ${BASE_ISO} (all timestamps IST)

## Sheets

| Sheet | Rows | Contents |
|---|---:|---|
${sheets.map((s) => `| ${s.name} | ${s.rows} | ${describe(s.name)} |`).join("\n")}

## Building the workbook

Each CSV is one sheet of \`AI_Operations_Client_Telemetry.xlsx\`. To assemble:

1. Open a new workbook in Excel.
2. For each CSV, use Data > Get Data > From Text/CSV and name the sheet after
   the file (for example \`Telemetry\`).
3. Save as \`AI_Operations_Client_Telemetry.xlsx\`.

Or from a shell with LibreOffice available:

\`\`\`
libreoffice --headless --convert-to xlsx dataset/*.csv
\`\`\`

## Key identifiers

Identifiers are consistent with the application. The primary scenarios are:

- **INC-4417** — SD-WAN primary WAN path degradation on WAN-EDGE-MUM-07 at Mumbai-01.
  23 events, 5 alerts, 93% confidence, 3 services at SLA risk.
- **INC-4420** — Managed Cloud capacity saturation on CLD-NODE-PUN-04 at Pune-02.
- **INC-4418** — Coordinated security anomaly on EP-DEL-2291 at Delhi-04.

CMDB, asset, discovery, change, integration and closed-loop identifiers:

- **CHG-7731** — Delhi-04 firewall rule widening, 40 minutes before INC-4418 opened
  (Change_Correlations: "Possible").
- **CHG-7702** — Failed firmware upgrade to 17.6.5 on WAN-EDGE-MUM-07, 6 days before
  INC-4417 (same CI, "Possible"); explains the Reconciliation attribute-drift row.
- **CHG-7745** — Scheduled decommission of CLD-NODE-PUN-05 in 90 minutes; drives the
  "Unsafe" verdict for ACT-102 in Twin_Precheck_Results.
- **EP-DEL-2291** — Unmanaged endpoint (Reconciliation kind "Discovered, not in CMDB"),
  linked to INC-4418, with no Asset_Register row.
- **DSW-KOL-01**, **FW-DEL-01** — Twin_Single_Points_Of_Failure entries with no live
  redundant peer.
`;

function describe(name: string) {
  const map: Record<string, string> = {
    Service_Inventory: "Service catalogue with domain, journey, SLA target and components",
    Customers: "Enterprise customers, segments, sites and subscribed services",
    Sites: "Sites with region, city, customers and installed components",
    Telemetry: "Timestamped metric observations across the 3-hour window",
    Events: "Individual operational events with their alert and incident grouping",
    Incidents: "Correlated problems with root cause, confidence, impact and action",
    SLA_Metrics: "Per-service health score and SLA position",
    Predictions: "Forward-looking predictions with probability and time to impact",
    Remediation_History: "Recommendation, approval, action, result and verification",
    CMDB_CIs: "Configuration items: class, tier, site, criticality, capacity, redundancy",
    CI_Relationships: "Typed relationships between CIs (depends_on, serves, backs_up, ...)",
    Asset_Register: "Lifecycle, warranty, support and cost per physical/licensed CI",
    Software_Licences: "Entitled vs. consumed seats, renewal dates and annual cost",
    Discovery_Runs: "Simulated discovery run history by source",
    Reconciliation: "CMDB vs. discovered estate: matched, drifted, unmanaged, stale",
    Changes: "Change records over the last 7 days and next 24 hours",
    Change_Correlations: "Changes correlated against each problem, with likelihood",
    Integrations: "Connector status, direction, volume and error rate",
    ITSM_Tickets: "Simulated ServiceNow ticket per problem, with the latest work note",
    Change_Requests: "Change request per playbook, with risk, backout and twin pre-check",
    Notifications: "Outbound notifications by channel and target",
    CMDB_Updates: "Simulated CMDB write-backs from playbook verification",
    Twin_Single_Points_Of_Failure: "CIs whose failure still reaches a Critical service",
    Twin_Precheck_Results: "Digital twin pre-check verdict for every recommended action",
  };
  return map[name] ?? "";
}

writeFileSync(join(outDir, "README.md"), readme, "utf8");

const total = sheets.reduce((a, s) => a + s.rows, 0);
console.log(`Exported ${sheets.length} sheets (${total} rows) to ${outDir}`);
for (const s of sheets) console.log(`  ${s.name}.csv — ${s.rows} rows`);
