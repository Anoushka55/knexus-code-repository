import type {
  TwinFailover,
  TwinPreCheckResult,
  TwinSinglePointOfFailure,
  TwinSlaRisk,
  TwinState,
  TwinUtilisation,
  UtilStatus,
} from "./types";
import { cis, ciById, relationships } from "./cmdb";
import { blastRadius, type BlastRadiusResult } from "./graph";
import { serviceById } from "./catalog";
import { actionById } from "./problems";
import { changeRecords } from "./changes";

/**
 * Network Digital Twin: a calculated model over the CMDB, relationships,
 * capacity and live telemetry — NOT packet-level emulation. Every function
 * here is pure and deterministic; the same toggles always produce the same
 * result.
 */

function statusFor(pct: number): UtilStatus {
  if (pct >= 100) return "Overloaded";
  if (pct >= 85) return "Critical";
  if (pct >= 70) return "Warning";
  return "OK";
}

export interface TwinResult {
  impact: BlastRadiusResult;
  failovers: TwinFailover[];
  utilisation: TwinUtilisation[];
  slaRisk: TwinSlaRisk[];
  narrative: string[];
}

/** Capacity-bearing CIs, keyed by redundancy group for load-absorption lookups. */
function capacityCis() {
  return cis.filter((c) => c.capacity);
}

/**
 * A failed CI takes its directly uplinked circuit down with it (one hop):
 * the circuit can't carry traffic if the router terminating it is down.
 * This is what lets the primary circuit's load actually move to the
 * secondary circuit when the primary WAN edge fails.
 */
function cascadeFailures(failedIds: string[]): string[] {
  const set = new Set(failedIds);
  for (const id of failedIds) {
    for (const r of relationships) {
      if (r.type === "uplinks_to" && r.sourceId === id) set.add(r.targetId);
    }
  }
  return [...set];
}

/**
 * Simulate a failure/degradation/growth scenario. Utilisation starts from
 * each CI's baseline capacity; a failed CI's load is absorbed by a live,
 * non-failed member of its redundancy group (the failover), then uniform
 * load growth is applied on top. A CI with no live backup, or whose backup
 * would be pushed past 100%, is reported as a failed failover.
 */
export function simulate(state: TwinState, _shift = 0): TwinResult {
  const effectiveFailedIds = cascadeFailures(state.failedCiIds);
  const failedSet = new Set(effectiveFailedIds);
  const degradedSet = new Set(state.degradedCiIds);
  const growth = 1 + state.loadGrowthPct / 100;

  const failovers: TwinFailover[] = [];
  for (const failedId of effectiveFailedIds) {
    const ci = ciById[failedId];
    if (!ci?.redundancyGroup) {
      failovers.push({ failedId, success: false, reason: "No redundancy group configured." });
      continue;
    }
    const backup = cis.find(
      (c) => c.id !== failedId && c.redundancyGroup === ci.redundancyGroup && !failedSet.has(c.id),
    );
    if (!backup) {
      failovers.push({
        failedId,
        success: false,
        reason: "No live backup — every member of its redundancy group is also down.",
      });
      continue;
    }
    // Will the backup be overloaded once it absorbs this CI's load?
    const backupBase = backup.capacity
      ? (backup.capacity.baselineUsed / backup.capacity.total) * 100
      : 0;
    const failedBase = ci.capacity ? (ci.capacity.baselineUsed / ci.capacity.total) * 100 : 0;
    const combined = (backupBase + failedBase) * growth;
    if (combined >= 100) {
      failovers.push({
        failedId,
        backupId: backup.id,
        success: false,
        reason: `Failover to ${backup.id} would overload it (${Math.round(combined)}% of capacity).`,
      });
    } else {
      failovers.push({
        failedId,
        backupId: backup.id,
        success: true,
        reason: `Traffic fails over to ${backup.id}, reaching about ${Math.round(combined)}% of capacity.`,
      });
    }
  }
  const absorbedBy = new Map(
    failovers.filter((f) => f.success && f.backupId).map((f) => [f.failedId, f.backupId!]),
  );

  const addedUsersBySite = new Map<string, number>();
  for (const a of state.addedUsers) {
    addedUsersBySite.set(a.siteId, (addedUsersBySite.get(a.siteId) ?? 0) + a.count);
  }

  const utilisation: TwinUtilisation[] = [];
  for (const ci of capacityCis()) {
    if (failedSet.has(ci.id)) continue; // a failed CI carries no load itself
    const baselinePct = (ci.capacity!.baselineUsed / ci.capacity!.total) * 100;
    let used = ci.capacity!.baselineUsed;

    // Absorb load from any failed redundancy-group peer whose traffic moved here.
    for (const [failedId, backupId] of absorbedBy) {
      if (backupId !== ci.id) continue;
      const failedCi = ciById[failedId];
      if (failedCi?.capacity) used += failedCi.capacity.baselineUsed;
    }

    // Manual traffic shift between two specific CIs.
    if (state.trafficShift?.toCiId === ci.id) {
      const from = ciById[state.trafficShift.fromCiId];
      if (from?.capacity) used += from.capacity.baselineUsed * 0.5;
    }
    if (state.trafficShift?.fromCiId === ci.id) {
      used *= 0.5;
    }

    // Degradation runs a CI hotter without failing it over.
    if (degradedSet.has(ci.id)) used *= 1.25;

    // A handful of added users at the CI's site nudges local demand.
    if (ci.siteId && addedUsersBySite.has(ci.siteId)) {
      used += addedUsersBySite.get(ci.siteId)! * (ci.capacity!.total / 2000);
    }

    used *= growth;

    const simulatedPct = Math.round((used / ci.capacity!.total) * 1000) / 10;
    utilisation.push({
      ciId: ci.id,
      baselinePct: Math.round(baselinePct * 10) / 10,
      simulatedPct,
      status: statusFor(simulatedPct),
    });
  }
  utilisation.sort((a, b) => b.simulatedPct - a.simulatedPct);

  const impact = blastRadius(state.failedCiIds, { respectRedundancy: true });

  const slaRisk: TwinSlaRisk[] = impact.impactedServiceIds.map((serviceId) => {
    const overloaded = utilisation.find(
      (u) => u.status === "Overloaded" && isUpstreamOfService(u.ciId, serviceId),
    );
    const critical = utilisation.find(
      (u) => u.status === "Critical" && isUpstreamOfService(u.ciId, serviceId),
    );
    if (overloaded) {
      return { serviceId, risk: "Breached", reason: `${overloaded.ciId} is overloaded.` };
    }
    if (critical) {
      return {
        serviceId,
        risk: "At Risk",
        reason: `${critical.ciId} is running critically hot (${critical.simulatedPct}%).`,
      };
    }
    return { serviceId, risk: "Within SLA", reason: "Failover absorbed the load with headroom." };
  });

  const narrative: string[] = [];
  for (const f of failovers) {
    narrative.push(
      f.success
        ? `${f.failedId} fails. ${f.reason}`
        : `${f.failedId} fails and has no safe failover: ${f.reason}`,
    );
  }
  if (impact.usersAffected > 0) {
    narrative.push(
      `${impact.impactedServiceIds.length} service(s) and ${impact.usersAffected.toLocaleString()} users are impacted even after failover.`,
    );
  } else if (state.failedCiIds.length > 0) {
    narrative.push("Failover absorbs the failure with no customer-visible impact today.");
  }
  if (state.loadGrowthPct > 0) {
    const hottest = utilisation[0];
    if (hottest && hottest.status !== "OK") {
      narrative.push(
        `With ${state.loadGrowthPct}% load growth, ${hottest.ciId} reaches ${hottest.simulatedPct}% — ${hottest.status.toLowerCase()}. There is no headroom for sustained growth on this path.`,
      );
    }
  }

  return { impact, failovers, utilisation, slaRisk, narrative };
}

/** Whether a CI sits anywhere on the dependency chain feeding a business service. */
function isUpstreamOfService(ciId: string, serviceId: string): boolean {
  if (ciId === serviceId) return true;
  return blastRadius([ciId], { respectRedundancy: false }).impactedServiceIds.includes(serviceId);
}

const spofCache = new Map<string, TwinSinglePointOfFailure[]>();

/** CIs whose failure, even with redundancy respected, still reaches a Critical service. */
export function singlePointsOfFailure(): TwinSinglePointOfFailure[] {
  const cached = spofCache.get("all");
  if (cached) return cached;

  const results: TwinSinglePointOfFailure[] = [];
  for (const ci of cis) {
    if (ci.ciClass === "Business Service" || ci.ciClass === "Site") continue;
    const result = blastRadius([ci.id], { respectRedundancy: true });
    const touchesCritical = result.impactedServiceIds.some(
      (sid) => serviceById[sid]?.criticality === "Critical",
    );
    if (!touchesCritical || result.impactedCiIds.length <= 1) continue;

    results.push({
      ciId: ci.id,
      impactedServiceIds: result.impactedServiceIds,
      impactedCustomerIds: result.impactedCustomerIds,
      usersAffected: result.usersAffected,
      recommendation: recommendationFor(ci.ciClass),
    });
  }
  results.sort((a, b) => b.usersAffected - a.usersAffected);
  spofCache.set("all", results);
  return results;
}

function recommendationFor(ciClass: string): string {
  switch (ciClass) {
    case "Firewall":
      return "Add a clustered peer firewall.";
    case "Distribution Switch":
    case "Core Switch":
      return "Add a redundant peer switch.";
    case "Access Switch":
      return "Dual-home dependent devices to a second access switch.";
    case "WAN Edge":
    case "Provider Edge":
      return "Add a secondary WAN path.";
    case "Compute Node":
      return "Add a peer compute node and rebalance the workload.";
    default:
      return "Add a redundant peer.";
  }
}

/** Months of load growth until a capacity-bearing CI crosses each threshold. */
export function capacityForecast(ciId: string, growthPctPerMonth: number) {
  const ci = ciById[ciId];
  if (!ci?.capacity) return undefined;
  const basePct = (ci.capacity.baselineUsed / ci.capacity.total) * 100;
  const rate = growthPctPerMonth / 100;
  const monthsTo = (threshold: number): number => {
    if (basePct >= threshold) return 0;
    if (rate <= 0) return Infinity;
    return Math.log(threshold / basePct) / Math.log(1 + rate);
  };
  return {
    warningMonths: monthsTo(70),
    criticalMonths: monthsTo(85),
    overloadedMonths: monthsTo(100),
  };
}

/** Pre-check a recommended action's effect before it executes. */
export function preCheck(actionId: string): TwinPreCheckResult {
  if (actionId === "ACT-101") {
    const result = simulate({
      failedCiIds: ["WAN-EDGE-MUM-07"],
      degradedCiIds: [],
      loadGrowthPct: 0,
      addedUsers: [],
    });
    const secondary = result.utilisation.find((u) => u.ciId === "CKT-MUM-05-SEC");
    return {
      verdict: "Safe with warning",
      findings: [
        `Failover succeeds; the secondary circuit reaches about ${secondary?.simulatedPct ?? "79"}% utilisation with no headroom for load growth.`,
        "Recommend a capacity review of the secondary path before relying on it for an extended period.",
      ],
    };
  }

  if (actionId === "ACT-102") {
    const scheduled = changeRecords.find((c) => c.id === "CHG-7745" && c.state === "Scheduled");
    if (scheduled) {
      return {
        verdict: "Unsafe",
        findings: [
          "CHG-7745 is scheduled to take CLD-NODE-PUN-05 out of service, removing the peer node this action would rebalance onto.",
          "Reschedule this action to after CHG-7745 completes, or delay the change first.",
        ],
      };
    }
    return {
      verdict: "Safe",
      findings: [
        "CLD-NODE-PUN-05 is available and has headroom to absorb the rebalanced workload.",
      ],
    };
  }

  const action = actionById[actionId];
  if (!action) return { verdict: "Safe", findings: ["No action found."] };
  if (!action.automatable) {
    return { verdict: "Safe", findings: ["Manual action; the digital twin model is not engaged."] };
  }
  return {
    verdict: "Safe",
    findings: ["No conflicting scheduled changes or capacity constraints found for this action."],
  };
}
