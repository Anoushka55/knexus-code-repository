import type { FieldMapping, Integration, IntegrationActivity } from "./types";

/**
 * Integrations Hub. Every connector here is simulated — no real ServiceNow,
 * Teams, PagerDuty or cloud API connection exists. lastSyncMinutesAgo and
 * recentActivity advance deterministically with `shift`; nothing else here
 * is time-varying.
 */

interface IntegrationDef extends Omit<Integration, "lastSyncMinutesAgo" | "recentActivity"> {
  syncIntervalMinutes: number;
  /** Activity entries at fixed offsets before "now"; negative surfaces in the future as shift advances. */
  activityOffsets: { offset: number; message: string; level: IntegrationActivity["level"] }[];
}

const serviceNowMappings: FieldMapping[] = [
  { source: "problem.id", target: "incident.correlation_id" },
  { source: "problem.deviceId", target: "incident.cmdb_ci" },
  { source: "problem.severity = P1", target: "incident.urgency = 1, incident.impact = 1" },
  { source: "problem.severity = P2", target: "incident.urgency = 2, incident.impact = 2" },
  { source: "problem.rootCause", target: "incident.short_description" },
  { source: "cmdb.ConfigurationItem", target: "cmdb_ci" },
  { source: "cmdb.CiRelationship", target: "cmdb_rel_ci" },
];

const defs: IntegrationDef[] = [
  {
    id: "INT-SNOW",
    name: "ServiceNow",
    category: "ITSM",
    direction: "Bidirectional",
    vendorLabel: "ServiceNow (ITSM & CMDB)",
    status: "Connected",
    authMethod: "OAuth 2.0",
    recordsLast24h: 182,
    errorRatePct: 0.4,
    objects: ["Incident", "Change Request", "CMDB CI", "Relationship"],
    fieldMappings: serviceNowMappings,
    syncIntervalMinutes: 5,
    activityOffsets: [
      { offset: 4, message: "Synced 6 incidents, 2 change requests", level: "info" },
      { offset: 19, message: "Synced 182 CMDB CI updates", level: "info" },
    ],
  },
  {
    id: "INT-TEAMS",
    name: "Microsoft Teams",
    category: "Collaboration",
    direction: "Outbound",
    vendorLabel: "Microsoft Teams",
    status: "Connected",
    authMethod: "OAuth 2.0",
    recordsLast24h: 64,
    errorRatePct: 0,
    objects: ["Notification", "Incident card"],
    fieldMappings: [
      { source: "problem.severity = P1", target: "channel = #ops-p1-bridge" },
      { source: "problem.severity = P2", target: "channel = #ops-notifications" },
    ],
    syncIntervalMinutes: 2,
    activityOffsets: [{ offset: 6, message: "Posted P1 bridge card for INC-4417", level: "info" }],
  },
  {
    id: "INT-SLACK",
    name: "Slack",
    category: "Collaboration",
    direction: "Outbound",
    vendorLabel: "Slack",
    status: "Connected",
    authMethod: "OAuth 2.0",
    recordsLast24h: 41,
    errorRatePct: 0,
    objects: ["Notification"],
    fieldMappings: [{ source: "problem.domainId = security", target: "channel = #soc-triage" }],
    syncIntervalMinutes: 3,
    activityOffsets: [
      { offset: 11, message: "Posted SOC case summary for INC-4418", level: "info" },
    ],
  },
  {
    id: "INT-PAGERDUTY",
    name: "PagerDuty",
    category: "On-call",
    direction: "Outbound",
    vendorLabel: "PagerDuty",
    status: "Connected",
    authMethod: "API token",
    recordsLast24h: 23,
    errorRatePct: 0,
    objects: ["Incident", "Escalation"],
    fieldMappings: [
      { source: "problem.severity = P1", target: "pagerduty.urgency = high" },
      { source: "problem.owner", target: "pagerduty.assignee" },
    ],
    syncIntervalMinutes: 4,
    activityOffsets: [{ offset: 2, message: "Paged on-call for INC-4417 (P1)", level: "warn" }],
  },
  {
    id: "INT-SMTP",
    name: "Email (SMTP)",
    category: "Collaboration",
    direction: "Outbound",
    vendorLabel: "Email (SMTP)",
    status: "Connected",
    authMethod: "Service account",
    recordsLast24h: 96,
    errorRatePct: 0.2,
    objects: ["Notification", "Digest"],
    fieldMappings: [{ source: "report.daily_digest", target: "distribution_list" }],
    syncIntervalMinutes: 30,
    activityOffsets: [
      { offset: 24, message: "Sent daily service assurance digest", level: "info" },
    ],
  },
  {
    id: "INT-SYSLOG",
    name: "Syslog collector",
    category: "Observability",
    direction: "Inbound",
    vendorLabel: "Syslog collector",
    status: "Connected",
    authMethod: "Syslog/TLS",
    recordsLast24h: 1970,
    errorRatePct: 0.1,
    objects: ["Event"],
    fieldMappings: [{ source: "syslog.severity", target: "event.severity" }],
    syncIntervalMinutes: 1,
    activityOffsets: [{ offset: 1, message: "Ingested 42 firewall events", level: "info" }],
  },
  {
    id: "INT-NETFLOW",
    name: "NetFlow collector",
    category: "Observability",
    direction: "Inbound",
    vendorLabel: "NetFlow collector",
    status: "Connected",
    authMethod: "Service account",
    recordsLast24h: 5840,
    errorRatePct: 0.3,
    objects: ["Event", "Telemetry"],
    fieldMappings: [{ source: "netflow.interface_util", target: "telemetry.wan_utilization_pct" }],
    syncIntervalMinutes: 1,
    activityOffsets: [
      { offset: 1, message: "Ingested flow records from 12 WAN edges", level: "info" },
    ],
  },
  {
    id: "INT-SNMP",
    name: "SNMP poller",
    category: "Discovery & CMDB",
    direction: "Inbound",
    vendorLabel: "SNMP poller",
    status: "Connected",
    authMethod: "SNMPv3",
    recordsLast24h: 1310,
    errorRatePct: 0.2,
    objects: ["CMDB CI", "Telemetry"],
    fieldMappings: [{ source: "snmp.ifTable", target: "cmdb.ConfigurationItem.capacity" }],
    syncIntervalMinutes: 15,
    activityOffsets: [{ offset: 6, message: "Polled 42 switches and controllers", level: "info" }],
  },
  {
    id: "INT-LLDP",
    name: "LLDP/CDP topology crawl",
    category: "Discovery & CMDB",
    direction: "Inbound",
    vendorLabel: "LLDP/CDP collector",
    status: "Connected",
    authMethod: "SNMPv3",
    recordsLast24h: 900,
    errorRatePct: 0.1,
    objects: ["CMDB Relationship"],
    fieldMappings: [{ source: "lldp.adjacency", target: "cmdb.CiRelationship" }],
    syncIntervalMinutes: 30,
    activityOffsets: [
      { offset: 18, message: "Confirmed 5 edge-router adjacencies", level: "info" },
    ],
  },
  {
    id: "INT-VCENTER",
    name: "vCenter",
    category: "Cloud",
    direction: "Inbound",
    vendorLabel: "vCenter",
    status: "Connected",
    authMethod: "Service account",
    recordsLast24h: 1200,
    errorRatePct: 0.1,
    objects: ["CMDB CI", "Telemetry"],
    fieldMappings: [{ source: "vcenter.vm_inventory", target: "cmdb.ConfigurationItem" }],
    syncIntervalMinutes: 10,
    activityOffsets: [
      { offset: 8, message: "Synced compute inventory for Pune-02", level: "info" },
    ],
  },
  {
    id: "INT-CLOUDWATCH",
    name: "AWS CloudWatch",
    category: "Cloud",
    direction: "Inbound",
    vendorLabel: "AWS CloudWatch",
    status: "Connected",
    authMethod: "API token",
    recordsLast24h: 1100,
    errorRatePct: 0.2,
    objects: ["Telemetry"],
    fieldMappings: [{ source: "cloudwatch.metric", target: "telemetry.cpu_pct" }],
    syncIntervalMinutes: 5,
    activityOffsets: [{ offset: 3, message: "Pulled compute metrics for 3 nodes", level: "info" }],
  },
  {
    id: "INT-AZUREMON",
    name: "Azure Monitor",
    category: "Observability",
    direction: "Inbound",
    vendorLabel: "Azure Monitor",
    status: "Degraded",
    authMethod: "OAuth 2.0",
    recordsLast24h: 820,
    errorRatePct: 6.4,
    objects: ["Telemetry"],
    fieldMappings: [{ source: "azuremonitor.metric", target: "telemetry.response_time_ms" }],
    syncIntervalMinutes: 5,
    activityOffsets: [
      { offset: 2, message: "API throttled (429); backing off and retrying", level: "warn" },
      { offset: 14, message: "API throttled (429); backing off and retrying", level: "warn" },
      { offset: 31, message: "Sync completed with partial data", level: "warn" },
    ],
  },
  {
    id: "INT-EDR",
    name: "EDR platform",
    category: "Security",
    direction: "Inbound",
    vendorLabel: "EDR platform",
    status: "Connected",
    authMethod: "API token",
    recordsLast24h: 540,
    errorRatePct: 0.3,
    objects: ["Event", "Case"],
    fieldMappings: [{ source: "edr.anomaly_score", target: "event.endpoint_anomalies" }],
    syncIntervalMinutes: 5,
    activityOffsets: [
      { offset: 4, message: "Flagged endpoint anomaly on EP-DEL-2291", level: "warn" },
    ],
  },
  {
    id: "INT-SIEM",
    name: "SIEM",
    category: "Security",
    direction: "Bidirectional",
    vendorLabel: "SIEM",
    status: "Connected",
    authMethod: "API token",
    recordsLast24h: 760,
    errorRatePct: 0.2,
    objects: ["Event", "Case"],
    fieldMappings: [
      { source: "siem.correlation_rule", target: "problem.correlationBasis" },
      { source: "problem.id", target: "siem.case_id" },
    ],
    syncIntervalMinutes: 5,
    activityOffsets: [{ offset: 9, message: "Raised correlated case for INC-4418", level: "warn" }],
  },
];

/** Live-state integrations as they stand `shift` minutes into the simulation. */
export function getIntegrations(shift = 0): Integration[] {
  return defs.map((d) => {
    const { syncIntervalMinutes, activityOffsets, ...rest } = d;
    const lastSyncMinutesAgo =
      syncIntervalMinutes -
      (((shift % syncIntervalMinutes) + syncIntervalMinutes) % syncIntervalMinutes);
    const recentActivity: IntegrationActivity[] = activityOffsets
      .map((a) => ({ minutesAgo: a.offset + shift, message: a.message, level: a.level }))
      .filter((a) => a.minutesAgo >= 0);
    return { ...rest, lastSyncMinutesAgo, recentActivity };
  });
}

export const integrationById: Record<string, IntegrationDef> = Object.fromEntries(
  defs.map((d) => [d.id, d]),
);

export function integrationSummary(shift = 0) {
  const all = getIntegrations(shift);
  return {
    connected: all.filter((i) => i.status === "Connected").length,
    degraded: all.filter((i) => i.status === "Degraded").length,
    error: all.filter((i) => i.status === "Error").length,
    paused: all.filter((i) => i.status === "Paused").length,
    total: all.length,
  };
}

/**
 * Inbound observability/cloud volume foots exactly to rawSignalVolume24h in
 * events.ts: NetFlow = connectivity (5,840), Syslog = security (1,970),
 * SNMP + LLDP = infrastructure (1,310 + 900 = 2,210), vCenter + CloudWatch +
 * Azure Monitor = cloud (1,200 + 1,100 + 820 = 3,120).
 */
export const inboundObservabilityRecords24h = defs
  .filter((d) => d.category === "Observability" || d.category === "Cloud")
  .reduce((sum, d) => sum + d.recordsLast24h, 0);
