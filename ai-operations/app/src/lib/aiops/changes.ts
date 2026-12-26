import type { ChangeCorrelation, ChangeRecord, ChangeLikelihood } from "./types";
import { downstreamOf, upstreamOf } from "./graph";
import { getProblems } from "./problems";
import { relationships } from "./cmdb";

const DIRECT_PARENT_TYPES = new Set(["depends_on", "runs_on", "uplinks_to", "connects_to"]);

/** CIs that directly (one hop) depend on this CI — a tighter notion of "sibling" than full upstream. */
function directParentsOf(ciId: string): Set<string> {
  const parents = new Set<string>();
  for (const r of relationships) {
    if (r.targetId === ciId && DIRECT_PARENT_TYPES.has(r.type)) parents.add(r.sourceId);
  }
  return parents;
}

/**
 * Change management and change correlation. A large share of real-world
 * outages are change-induced, so every problem can answer "what changed?"
 * Everything here is static except the window computed against `shift`.
 */

export const changeRecords: ChangeRecord[] = [
  {
    id: "CHG-7702",
    title: "Firmware upgrade to 17.6.5 — WAN-EDGE-MUM-07",
    type: "Normal",
    state: "Failed",
    ciIds: ["WAN-EDGE-MUM-07"],
    siteId: "Mumbai-01",
    implementedMinutesAgo: 6 * 1440,
    requestedBy: "A. Mehta",
    approvedBy: "L2 Change Board",
    risk: "High",
    summary:
      "Scheduled firmware upgrade to clear a known CRC-error defect. The upgrade failed partway and rolled back automatically; the CMDB record was not corrected afterwards.",
    source: "ITSM",
  },
  {
    id: "CHG-7731",
    title: "Firewall rule set update — Delhi-04 perimeter",
    type: "Normal",
    state: "Implemented",
    ciIds: ["FW-DEL-01"],
    siteId: "Delhi-04",
    implementedMinutesAgo: 74,
    requestedBy: "R. Iyer",
    approvedBy: "Security Change Board",
    risk: "Medium",
    summary:
      "Widened inbound policy for a partner IP range ahead of a vendor integration. The anomalous source range in INC-4418 sits adjacent to the newly permitted range.",
    source: "ITSM",
  },
  {
    id: "CHG-7745",
    title: "Decommission secondary compute node — CLD-NODE-PUN-05",
    type: "Normal",
    state: "Scheduled",
    ciIds: ["CLD-NODE-PUN-05"],
    siteId: "Pune-02",
    scheduledInMinutes: 90,
    requestedBy: "N. Sharma",
    approvedBy: "Cloud Change Board",
    risk: "High",
    summary:
      "Planned maintenance window to patch and briefly take CLD-NODE-PUN-05 out of service — removing the peer node the cloud scenario's rebalance would otherwise use.",
    source: "ITSM",
  },

  /* Routine changes elsewhere, unrelated to the open scenarios. */
  {
    id: "CHG-7601",
    title: "Access switch firmware patch — ASW-BLR-02",
    type: "Standard",
    state: "Implemented",
    ciIds: ["ASW-BLR-02"],
    siteId: "Bengaluru-03",
    implementedMinutesAgo: 410,
    requestedBy: "S. Kapoor",
    approvedBy: "Auto-approved",
    risk: "Low",
    summary: "Routine quarterly firmware patch, no incidents since.",
    source: "ITSM",
  },
  {
    id: "CHG-7612",
    title: "VLAN re-numbering — ASW-HYD-01",
    type: "Standard",
    state: "Implemented",
    ciIds: ["ASW-HYD-01"],
    siteId: "Hyderabad-06",
    implementedMinutesAgo: 540,
    requestedBy: "P. Nair",
    approvedBy: "Auto-approved",
    risk: "Low",
    summary: "Consolidated two VLANs ahead of a floor move.",
    source: "ITSM",
  },
  {
    id: "CHG-7618",
    title: "Backup schedule adjustment — CLD-NODE-BLR-02",
    type: "Standard",
    state: "Implemented",
    ciIds: ["CLD-NODE-BLR-02"],
    siteId: "Bengaluru-03",
    implementedMinutesAgo: 620,
    requestedBy: "N. Sharma",
    approvedBy: "Auto-approved",
    risk: "Low",
    summary: "Shifted the nightly backup window by 30 minutes.",
    source: "ITSM",
  },
  {
    id: "CHG-7623",
    title: "WLC capacity licence applied — WLC-PUN-01",
    type: "Standard",
    state: "Implemented",
    ciIds: ["WLC-PUN-01"],
    siteId: "Pune-02",
    implementedMinutesAgo: 700,
    requestedBy: "V. Reddy",
    approvedBy: "Auto-approved",
    risk: "Low",
    summary: "Applied the renewed AP capacity licence.",
    source: "ITSM",
  },
  {
    id: "CHG-7640",
    title: "Core switch OS patch — CSW-DEL-02",
    type: "Normal",
    state: "Implemented",
    ciIds: ["CSW-DEL-02"],
    siteId: "Delhi-04",
    implementedMinutesAgo: 900,
    requestedBy: "R. Iyer",
    approvedBy: "Network Change Board",
    risk: "Medium",
    summary: "Security patch applied to the standby core switch during a low-traffic window.",
    source: "ITSM",
  },
  {
    id: "CHG-7655",
    title: "Circuit bandwidth increase — CKT-PUN-01-PRI",
    type: "Normal",
    state: "Implemented",
    ciIds: ["CKT-PUN-01-PRI"],
    siteId: "Pune-02",
    implementedMinutesAgo: 1200,
    requestedBy: "A. Mehta",
    approvedBy: "Network Change Board",
    risk: "Low",
    summary: "Upgraded committed bandwidth ahead of a retail peak-season forecast.",
    source: "ITSM",
  },
  {
    id: "CHG-7668",
    title: "SBC certificate renewal — SBC-MUM-01",
    type: "Standard",
    state: "Implemented",
    ciIds: ["SBC-MUM-01"],
    siteId: "Mumbai-01",
    implementedMinutesAgo: 1460,
    requestedBy: "S. Kapoor",
    approvedBy: "Auto-approved",
    risk: "Low",
    summary: "Routine TLS certificate renewal, no service interruption.",
    source: "ITSM",
  },
  {
    id: "CHG-7671",
    title: "Endpoint agent version rollout — EP-DEL-2317",
    type: "Standard",
    state: "Implemented",
    ciIds: ["EP-DEL-2317"],
    siteId: "Delhi-04",
    implementedMinutesAgo: 1800,
    requestedBy: "R. Iyer",
    approvedBy: "Auto-approved",
    risk: "Low",
    summary: "Rolled the endpoint agent forward one minor version.",
    source: "ITSM",
  },
  {
    id: "CHG-7684",
    title: "Distribution switch config backup automation — DSW-CHE-01",
    type: "Standard",
    state: "Implemented",
    ciIds: ["DSW-CHE-01"],
    siteId: "Chennai-07",
    implementedMinutesAgo: 2100,
    requestedBy: "P. Nair",
    approvedBy: "Auto-approved",
    risk: "Low",
    summary: "Enabled nightly config backup via the SSH collector.",
    source: "ITSM",
  },
  {
    id: "CHG-7690",
    title: "Firewall threat feed update — FW-MUM-03",
    type: "Standard",
    state: "Implemented",
    ciIds: ["FW-MUM-03"],
    siteId: "Mumbai-01",
    implementedMinutesAgo: 2460,
    requestedBy: "A. Mehta",
    approvedBy: "Auto-approved",
    risk: "Low",
    summary: "Applied the quarterly threat intelligence feed update.",
    source: "ITSM",
  },
  {
    id: "CHG-7703",
    title: "Access point placement adjustment — AP-PUN-02",
    type: "Standard",
    state: "Implemented",
    ciIds: ["AP-PUN-02"],
    siteId: "Pune-02",
    implementedMinutesAgo: 2800,
    requestedBy: "V. Reddy",
    approvedBy: "Auto-approved",
    risk: "Low",
    summary: "Relocated one AP to close a coverage gap.",
    source: "ITSM",
  },
  {
    id: "CHG-7709",
    title: "Provider edge BGP community tagging — MPLS-PE-MUM-02",
    type: "Normal",
    state: "Implemented",
    ciIds: ["MPLS-PE-MUM-02"],
    siteId: "Mumbai-01",
    implementedMinutesAgo: 3200,
    requestedBy: "A. Mehta",
    approvedBy: "Network Change Board",
    risk: "Medium",
    summary:
      "Added BGP community tags for a new customer VPN, unrelated to the current latency drift.",
    source: "ITSM",
  },
  {
    id: "CHG-7715",
    title: "Cloud workload tagging cleanup — WRK-ORDER-PROC",
    type: "Standard",
    state: "Implemented",
    ciIds: ["WRK-ORDER-PROC"],
    siteId: "Pune-02",
    implementedMinutesAgo: 3600,
    requestedBy: "N. Sharma",
    approvedBy: "Auto-approved",
    risk: "Low",
    summary: "Cost-allocation tag cleanup, no placement change.",
    source: "ITSM",
  },
  {
    id: "CHG-7720",
    title: "Access switch replaced — ASW-MUM-04",
    type: "Normal",
    state: "Implemented",
    ciIds: ["ASW-MUM-04"],
    siteId: "Mumbai-01",
    implementedMinutesAgo: 4100,
    requestedBy: "A. Mehta",
    approvedBy: "Network Change Board",
    risk: "Medium",
    summary: "Faulty access switch swapped under RMA.",
    source: "ITSM",
  },
  {
    id: "CHG-7726",
    title: "Endpoint security policy tightened — EP-DEL-2317",
    type: "Normal",
    state: "Implemented",
    ciIds: ["EP-DEL-2317"],
    siteId: "Delhi-04",
    implementedMinutesAgo: 5200,
    requestedBy: "R. Iyer",
    approvedBy: "Security Change Board",
    risk: "Medium",
    summary: "Tightened the application allow-list ahead of the audit.",
    source: "ITSM",
  },
  {
    id: "CHG-7738",
    title: "Distribution switch uplink re-cabling — DSW-BLR-02",
    type: "Normal",
    state: "Implemented",
    ciIds: ["DSW-BLR-02"],
    siteId: "Bengaluru-03",
    implementedMinutesAgo: 6300,
    requestedBy: "S. Kapoor",
    approvedBy: "Network Change Board",
    risk: "Medium",
    summary: "Re-homed an uplink during a planned cutover, completed without incident.",
    source: "ITSM",
  },
  {
    id: "CHG-7750",
    title: "SIP trunk codec negotiation update — SBC-BLR-02",
    type: "Normal",
    state: "Rolled back",
    ciIds: ["SBC-BLR-02"],
    siteId: "Bengaluru-03",
    implementedMinutesAgo: 1600,
    requestedBy: "S. Kapoor",
    approvedBy: "Voice Change Board",
    risk: "Medium",
    summary: "Codec preference change rolled back after a trial window showed no quality benefit.",
    source: "ITSM",
  },
  {
    id: "CHG-7761",
    title: "Core switch capacity review — CSW-PUN-01",
    type: "Standard",
    state: "Cancelled",
    ciIds: ["CSW-PUN-01"],
    siteId: "Pune-02",
    scheduledInMinutes: 2880,
    requestedBy: "N. Sharma",
    risk: "Low",
    summary: "Cancelled pending the outcome of the current capacity investigation.",
    source: "ITSM",
  },
];

export const changeById: Record<string, ChangeRecord> = Object.fromEntries(
  changeRecords.map((c) => [c.id, c]),
);

/* Correlation */

const WINDOW_MINUTES = 1440; // 24 hours, for indirect (upstream/downstream) matches
/** Same-CI matches look back further: a technician cares about any recent
 * history on the exact box that's failing now, not just the last 24h. */
const SAME_CI_WINDOW_MINUTES = 20160; // 14 days

function relationOf(
  changeCiIds: string[],
  deviceId: string,
): { relation: ChangeCorrelation["relation"] } | undefined {
  if (changeCiIds.includes(deviceId)) return { relation: "Same CI" };

  const up = upstreamOf(deviceId);
  const down = downstreamOf(deviceId);
  for (const ciId of changeCiIds) {
    if (up.has(ciId)) return { relation: "Upstream CI" };
    if (down.has(ciId)) return { relation: "Downstream CI" };
  }

  // Siblings under a shared *direct* parent (e.g. a firewall and an endpoint
  // that both feed the same business service one hop up) still warrant a
  // look. Deliberately one-hop-only: the full transitive upstream set is too
  // permissive and surfaces unrelated changes through distant shared hubs.
  const deviceParents = directParentsOf(deviceId);
  for (const ciId of changeCiIds) {
    const ciParents = directParentsOf(ciId);
    if ([...ciParents].some((id) => deviceParents.has(id))) return { relation: "Upstream CI" };
  }
  return undefined;
}

function likelihoodFor(score: number): ChangeLikelihood {
  if (score >= 70) return "Likely";
  if (score >= 35) return "Possible";
  return "Unlikely";
}

/** Changes correlated against a problem's device, graph-scoped and time-boxed. */
export function correlateChanges(problemId: string, shift = 0): ChangeCorrelation[] {
  const problem = getProblems(shift).find((p) => p.id === problemId);
  if (!problem) return [];

  const out: ChangeCorrelation[] = [];
  for (const change of changeRecords) {
    if (change.implementedMinutesAgo === undefined) continue; // not yet implemented
    const rel = relationOf(change.ciIds, problem.deviceId);
    if (!rel) continue;

    const changeMinutesAgo = change.implementedMinutesAgo + shift;
    const minutesBeforeProblem = changeMinutesAgo - problem.openedMinutesAgo;
    if (minutesBeforeProblem < 0) continue; // the change happened after the problem opened

    const window = rel.relation === "Same CI" ? SAME_CI_WINDOW_MINUTES : WINDOW_MINUTES;
    if (minutesBeforeProblem > window) continue;

    let score = rel.relation === "Same CI" ? 50 : 25;
    score +=
      minutesBeforeProblem <= 60
        ? 30
        : minutesBeforeProblem <= 360
          ? 20
          : minutesBeforeProblem <= 1440
            ? 10
            : 0;
    score += change.risk === "High" ? 15 : change.risk === "Medium" ? 8 : 0;

    out.push({
      problemId,
      changeId: change.id,
      relation: rel.relation,
      minutesBeforeProblem,
      likelihood: likelihoodFor(score),
      reasoning: change.summary,
    });
  }
  return out.sort((a, b) => a.minutesBeforeProblem - b.minutesBeforeProblem);
}

/** Changes in the last 7 days and next 24 hours, for the Changes screen. */
export function changesInWindow(shift = 0) {
  return changeRecords
    .map((c) => ({
      ...c,
      effectiveMinutesAgo:
        c.implementedMinutesAgo !== undefined
          ? c.implementedMinutesAgo + shift
          : -(c.scheduledInMinutes ?? 0) + shift,
    }))
    .filter((c) => c.effectiveMinutesAgo >= -1440 && c.effectiveMinutesAgo <= 7 * 1440)
    .sort((a, b) => a.effectiveMinutesAgo - b.effectiveMinutesAgo);
}

/** True when any change touches this CI, directly. */
export function changesForCi(ciId: string) {
  return changeRecords.filter((c) => c.ciIds.includes(ciId));
}
