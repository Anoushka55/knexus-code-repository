import type { DiscoveryRun, DiscoverySource, ReconciliationItem } from "./types";
import { cis, ciById } from "./cmdb";

/**
 * Discovery and CMDB reconciliation. Everything here is simulated: no real
 * SNMP, NetFlow, vCenter or syslog connection exists. Run progress and
 * "last discovered" timestamps are deterministic functions of `shift`.
 */

export const discoverySources: DiscoverySource[] = [
  {
    id: "DISC-SNMP",
    name: "SNMP poller",
    method: "SNMP",
    scope: "Core, distribution and access switches, wireless estate",
    schedule: "Every 15 minutes",
    ciClasses: [
      "Core Switch",
      "Distribution Switch",
      "Access Switch",
      "Wireless Controller",
      "Access Point",
    ],
  },
  {
    id: "DISC-NETFLOW",
    name: "NetFlow collector",
    method: "NetFlow",
    scope: "WAN and transport circuit utilisation",
    schedule: "Continuous",
    ciClasses: ["Circuit"],
  },
  {
    id: "DISC-LLDP",
    name: "LLDP/CDP topology crawl",
    method: "LLDP/CDP",
    scope: "Physical adjacency between edge and provider-edge routers",
    schedule: "Every 30 minutes",
    ciClasses: ["WAN Edge", "Provider Edge"],
  },
  {
    id: "DISC-SSH",
    name: "SSH config pull",
    method: "SSH config pull",
    scope: "Firewall and session border controller running configuration",
    schedule: "Every 6 hours",
    ciClasses: ["Firewall", "SBC"],
  },
  {
    id: "DISC-VCENTER",
    name: "vCenter API",
    method: "vCenter API",
    scope: "Managed cloud compute node inventory",
    schedule: "Every 10 minutes",
    ciClasses: ["Compute Node"],
  },
  {
    id: "DISC-CLOUDAPI",
    name: "Cloud provider API",
    method: "Cloud provider API",
    scope: "Cloud workload placement and billing inventory",
    schedule: "Hourly",
    ciClasses: ["Workload"],
  },
  {
    id: "DISC-AGENT",
    name: "Endpoint agent",
    method: "Endpoint agent",
    scope: "Managed endpoint inventory and posture",
    schedule: "Every 5 minutes",
    ciClasses: ["Endpoint"],
  },
  {
    id: "DISC-SYSLOG",
    name: "Firewall syslog collector",
    method: "Firewall syslog",
    scope: "Perimeter security events, including unmanaged device sightings",
    schedule: "Continuous",
    ciClasses: ["Firewall", "Endpoint"],
  },
];

export const sourceById: Record<string, DiscoverySource> = Object.fromEntries(
  discoverySources.map((s) => [s.id, s]),
);

const sourceForClass: Record<string, string> = {
  "Core Switch": "DISC-SNMP",
  "Distribution Switch": "DISC-SNMP",
  "Access Switch": "DISC-SNMP",
  "Wireless Controller": "DISC-SNMP",
  "Access Point": "DISC-SNMP",
  Circuit: "DISC-NETFLOW",
  "WAN Edge": "DISC-LLDP",
  "Provider Edge": "DISC-LLDP",
  Firewall: "DISC-SSH",
  SBC: "DISC-SSH",
  "Compute Node": "DISC-VCENTER",
  Workload: "DISC-CLOUDAPI",
  Endpoint: "DISC-AGENT",
};

function seed(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/* Set discoverySource and lastDiscoveredMinutesAgo on every discoverable CI. */
for (const c of cis) {
  const sourceId = sourceForClass[c.ciClass];
  if (!sourceId) continue;
  c.discoverySource = c.id === "EP-DEL-2291" ? "DISC-AGENT, DISC-SYSLOG" : sourceId;
  c.lastDiscoveredMinutesAgo = 2 + (seed(c.id) % 55);
}

// Story overrides: a stale CI (possible decommission) and an unreachable one.
if (ciById["ASW-KOL-02"]) ciById["ASW-KOL-02"].lastDiscoveredMinutesAgo = 9 * 1440;
if (ciById["EP-DEL-2291"]) ciById["EP-DEL-2291"].lastDiscoveredMinutesAgo = 3 * 1440 + 46;

/* Discovery run history: one recent run per source, the SNMP poller's
 * current run is "live" and advances with `shift`. */
interface RunDef {
  id: string;
  sourceId: string;
  startedMinutesAgo: number;
  durationMinutes: number;
  found: number;
  created: number;
  updated: number;
  unchanged: number;
  retired: number;
  live?: boolean;
}

const runDefs: RunDef[] = [
  {
    id: "RUN-001",
    sourceId: "DISC-SNMP",
    startedMinutesAgo: 6,
    durationMinutes: 7,
    found: 47,
    created: 0,
    updated: 2,
    unchanged: 44,
    retired: 1,
    live: true,
  },
  {
    id: "RUN-002",
    sourceId: "DISC-SNMP",
    startedMinutesAgo: 21,
    durationMinutes: 6,
    found: 47,
    created: 0,
    updated: 1,
    unchanged: 46,
    retired: 0,
  },
  {
    id: "RUN-003",
    sourceId: "DISC-NETFLOW",
    startedMinutesAgo: 3,
    durationMinutes: 1,
    found: 5,
    created: 0,
    updated: 0,
    unchanged: 5,
    retired: 0,
  },
  {
    id: "RUN-004",
    sourceId: "DISC-LLDP",
    startedMinutesAgo: 18,
    durationMinutes: 2,
    found: 5,
    created: 0,
    updated: 1,
    unchanged: 4,
    retired: 0,
  },
  {
    id: "RUN-005",
    sourceId: "DISC-SSH",
    startedMinutesAgo: 184,
    durationMinutes: 4,
    found: 4,
    created: 0,
    updated: 1,
    unchanged: 3,
    retired: 0,
  },
  {
    id: "RUN-006",
    sourceId: "DISC-VCENTER",
    startedMinutesAgo: 8,
    durationMinutes: 1,
    found: 3,
    created: 0,
    updated: 0,
    unchanged: 3,
    retired: 0,
  },
  {
    id: "RUN-007",
    sourceId: "DISC-CLOUDAPI",
    startedMinutesAgo: 44,
    durationMinutes: 2,
    found: 1,
    created: 0,
    updated: 0,
    unchanged: 1,
    retired: 0,
  },
  {
    id: "RUN-008",
    sourceId: "DISC-AGENT",
    startedMinutesAgo: 4,
    durationMinutes: 1,
    found: 1,
    created: 0,
    updated: 0,
    unchanged: 1,
    retired: 0,
  },
  {
    id: "RUN-009",
    sourceId: "DISC-SYSLOG",
    startedMinutesAgo: 1,
    durationMinutes: 1,
    found: 2,
    created: 0,
    updated: 0,
    unchanged: 1,
    retired: 0,
    live: true,
  },
  // Historical runs, aged out of the live window.
  {
    id: "RUN-010",
    sourceId: "DISC-SNMP",
    startedMinutesAgo: 1456,
    durationMinutes: 7,
    found: 47,
    created: 1,
    updated: 3,
    unchanged: 43,
    retired: 0,
  },
  {
    id: "RUN-011",
    sourceId: "DISC-SSH",
    startedMinutesAgo: 2944,
    durationMinutes: 5,
    found: 4,
    created: 0,
    updated: 2,
    unchanged: 2,
    retired: 0,
  },
  {
    id: "RUN-012",
    sourceId: "DISC-AGENT",
    startedMinutesAgo: 4420,
    durationMinutes: 1,
    found: 1,
    created: 1,
    updated: 0,
    unchanged: 0,
    retired: 0,
  },
];

/** Discovery runs as they stand `shift` minutes into the live simulation. */
export function buildRuns(shift = 0): DiscoveryRun[] {
  return runDefs.map((def) => {
    if (!def.live) {
      return {
        ...def,
        startedMinutesAgo: def.startedMinutesAgo + shift,
        status: "Completed",
        errors: [],
      };
    }
    // A live run: "Running" while it progresses through shift 0..6, then completed.
    const elapsed = shift;
    const running = elapsed < def.durationMinutes;
    const progress = Math.min(1, elapsed / def.durationMinutes);
    return {
      id: def.id,
      sourceId: def.sourceId,
      startedMinutesAgo: Math.max(0, def.durationMinutes - elapsed),
      durationMinutes: def.durationMinutes,
      status: running ? "Running" : "Completed",
      found: Math.round(def.found * progress),
      created: Math.round(def.created * progress),
      updated: Math.round(def.updated * progress),
      unchanged: Math.round(def.unchanged * progress),
      retired: Math.round(def.retired * progress),
      errors: [],
    };
  });
}

/* Reconciliation findings */

export const reconciliation: ReconciliationItem[] = [
  {
    id: "REC-001",
    kind: "Discovered, not in CMDB",
    ciId: "EP-DEL-2291",
    discoveredId: "EP-DEL-2291",
    siteId: "Delhi-04",
    detail:
      "First seen 3 days before the anchor via endpoint agent and firewall syslog. No asset record, no assigned owner.",
    firstSeenMinutesAgo: 3 * 1440 + 46,
    risk: "High",
    suggestedAction: "Register and assign owner; already isolated per the INC-4418 playbook.",
    linkedProblemId: "INC-4418",
  },
  {
    id: "REC-002",
    kind: "In CMDB, not seen",
    ciId: "ASW-KOL-02",
    discoveredId: "ASW-KOL-02",
    siteId: "Kolkata-08",
    detail:
      "No SNMP response for 9 days. Possible decommission or loss of management connectivity.",
    firstSeenMinutesAgo: 9 * 1440,
    risk: "Medium",
    suggestedAction: "Confirm decommission or dispatch a field check.",
  },
  {
    id: "REC-003",
    kind: "Attribute drift",
    ciId: "WAN-EDGE-MUM-07",
    discoveredId: "WAN-EDGE-MUM-07",
    siteId: "Mumbai-01",
    detail:
      "Live discovery reads firmware 17.6.3. The CMDB asset record was updated to 17.6.5 after a planned upgrade (CHG-7702) that failed; the record was never rolled back.",
    firstSeenMinutesAgo: 6 * 1440,
    risk: "Medium",
    suggestedAction: "Correct the CMDB record and re-schedule the firmware upgrade.",
    linkedProblemId: "INC-4417",
  },
  {
    id: "REC-004",
    kind: "Matched",
    ciId: "FW-DEL-01",
    discoveredId: "FW-DEL-01",
    siteId: "Delhi-04",
    detail: "Configuration and firmware match the last discovery pass.",
    firstSeenMinutesAgo: 184,
    risk: "Low",
    suggestedAction: "None.",
  },
  {
    id: "REC-005",
    kind: "Matched",
    ciId: "CLD-NODE-BLR-02",
    discoveredId: "CLD-NODE-BLR-02",
    siteId: "Bengaluru-03",
    detail: "Inventory and tags match the last discovery pass.",
    firstSeenMinutesAgo: 8,
    risk: "Low",
    suggestedAction: "None.",
  },
  {
    id: "REC-006",
    kind: "Matched",
    ciId: "DSW-PUN-01",
    discoveredId: "DSW-PUN-01",
    siteId: "Pune-02",
    detail: "Configuration and firmware match the last discovery pass.",
    firstSeenMinutesAgo: 21,
    risk: "Low",
    suggestedAction: "None.",
  },
  {
    id: "REC-007",
    kind: "Matched",
    ciId: "SBC-MUM-01",
    discoveredId: "SBC-MUM-01",
    siteId: "Mumbai-01",
    detail: "Configuration and firmware match the last discovery pass.",
    firstSeenMinutesAgo: 184,
    risk: "Low",
    suggestedAction: "None.",
  },
];

export const reconciliationKinds = [
  "Matched",
  "In CMDB, not seen",
  "Discovered, not in CMDB",
  "Attribute drift",
] as const;

/* Derived helpers */

const discoverableCis = cis.filter((c) => c.discoverySource);

export function coveragePct(): number {
  const seenRecently = discoverableCis.filter(
    (c) => (c.lastDiscoveredMinutesAgo ?? Infinity) <= 1440,
  ).length;
  return Math.round((seenRecently / discoverableCis.length) * 1000) / 10;
}

export function unmanagedCount(): number {
  return reconciliation.filter((r) => r.kind === "Discovered, not in CMDB").length;
}

export function staleCount(): number {
  return reconciliation.filter((r) => r.kind === "In CMDB, not seen").length;
}

export function attributeDriftCount(): number {
  return reconciliation.filter((r) => r.kind === "Attribute drift").length;
}

export function discoveredCount24h(): number {
  return discoverableCis.filter((c) => (c.lastDiscoveredMinutesAgo ?? Infinity) <= 1440).length;
}

/** CI ids flagged "Discovered, not in CMDB" — used to mark unmanaged nodes on the Service Map. */
export const unmanagedCiIds = new Set(
  reconciliation.filter((r) => r.kind === "Discovered, not in CMDB" && r.ciId).map((r) => r.ciId!),
);
