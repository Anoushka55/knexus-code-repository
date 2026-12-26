import type { AssetRecord, AssetRiskScore, CiClass, SoftwareLicence } from "./types";
import { cis, ciById } from "./cmdb";
import { predictions } from "./predictions";
import { hasLiveBackup, upstreamOf } from "./graph";
import { seriesFor, breachState } from "./telemetry";

/**
 * IT asset management. Every physical/licensed CI gets a lifecycle, warranty
 * and support record. All dates are anchored to the dataset export anchor
 * (2026-08-28, matching dataset/README.md) so "days remaining" is
 * deterministic — never the real current date.
 */

export const ANCHOR_ISO = "2026-08-28";
const ANCHOR_MS = new Date(`${ANCHOR_ISO}T00:00:00Z`).getTime();
const DAY_MS = 86_400_000;

function isoFromAnchor(days: number): string {
  return new Date(ANCHOR_MS + days * DAY_MS).toISOString().slice(0, 10);
}

/** Stable hash of a string, used only to spread static dates/costs — never time-varying. */
function seed(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

const assetEligibleClasses: CiClass[] = [
  "WAN Edge",
  "Provider Edge",
  "Core Switch",
  "Distribution Switch",
  "Access Switch",
  "Circuit",
  "Compute Node",
  "Firewall",
  "SBC",
  "Wireless Controller",
  "Access Point",
  "Endpoint",
];

/** Deliberately unmanaged — see discovery.ts. */
const NO_ASSET_RECORD = new Set(["EP-DEL-2291"]);

const manufacturerClassByCiClass: Record<string, string> = {
  "WAN Edge": "Branch edge router vendor A",
  "Provider Edge": "Provider edge router vendor A",
  "Core Switch": "Core switch vendor B",
  "Distribution Switch": "Distribution switch vendor B",
  "Access Switch": "Access switch vendor B",
  Circuit: "Carrier circuit vendor A",
  "Compute Node": "Compute platform vendor A",
  Firewall: "Firewall appliance vendor A",
  SBC: "Session border controller vendor C",
  "Wireless Controller": "Wireless LAN vendor B",
  "Access Point": "Wireless LAN vendor B",
  Endpoint: "Endpoint OEM vendor A",
};

const modelByCiClass: Record<string, string> = {
  "WAN Edge": "Edge Router 2200",
  "Provider Edge": "Provider Edge 4400",
  "Core Switch": "Core Switch 9600",
  "Distribution Switch": "Distribution Switch 7600",
  "Access Switch": "Access Switch 2960",
  Circuit: "Managed MPLS/Internet circuit",
  "Compute Node": "Compute Node R740",
  Firewall: "Firewall Appliance 3500",
  SBC: "SBC 2000",
  "Wireless Controller": "Wireless Controller 5520",
  "Access Point": "Access Point 2800",
  Endpoint: "Managed Workstation E7",
};

const owners = ["A. Mehta", "N. Sharma", "R. Iyer", "S. Kapoor", "P. Nair", "V. Reddy"];
const costCentres = ["CC-NET-100", "CC-CLOUD-200", "CC-SEC-300", "CC-UC-400", "CC-INFRA-500"];

function baseRecordFor(ciId: string): AssetRecord {
  const ci = ciById[ciId];
  const s = seed(ciId);
  const purchasedDaysAgo = 300 + (s % 1300); // 10 months .. ~4.5 years before anchor
  const purchaseDate = isoFromAnchor(-purchasedDaysAgo);
  const warrantyYears = 3;
  const warrantyEnd = isoFromAnchor(-purchasedDaysAgo + warrantyYears * 365);
  const endOfSale = isoFromAnchor(-purchasedDaysAgo + 4 * 365);
  const endOfSupport = isoFromAnchor(-purchasedDaysAgo + 6 * 365);
  const inWarranty = ANCHOR_MS < new Date(`${warrantyEnd}T00:00:00Z`).getTime();

  return {
    ciId,
    assetTag: "", // assigned after sort below
    manufacturerClass: manufacturerClassByCiClass[ci?.ciClass ?? ""] ?? "Unclassified vendor",
    model: modelByCiClass[ci?.ciClass ?? ""] ?? "Unclassified model",
    serialNumber: `SN-${s.toString(36).toUpperCase().slice(0, 8)}`,
    firmwareVersion: `${1 + (s % 9)}.${(s >> 4) % 10}.${(s >> 8) % 10}`,
    purchaseDate,
    warrantyEnd,
    supportContractId: `SUP-${(1000 + (s % 8999)).toString()}`,
    supportLevel: inWarranty ? "24x7x4" : s % 3 === 0 ? "NBD" : "24x7x4",
    endOfSale,
    endOfSupport,
    lifecycleState: "In Use",
    owner: owners[s % owners.length],
    costCentre: costCentres[s % costCentres.length],
    purchaseCost: 50_000 + (s % 20) * 15_000,
    annualSupportCost: 8_000 + (s % 12) * 2_500,
  };
}

const records: AssetRecord[] = cis
  .filter((c) => assetEligibleClasses.includes(c.ciClass) && !NO_ASSET_RECORD.has(c.id))
  .map((c) => baseRecordFor(c.id))
  .sort((a, b) => a.ciId.localeCompare(b.ciId))
  .map((r, i) => ({ ...r, assetTag: `AST-${String(i + 1).padStart(4, "0")}` }));

/* Story-relevant overrides */
function override(ciId: string, patch: Partial<AssetRecord>) {
  const idx = records.findIndex((r) => r.ciId === ciId);
  if (idx >= 0) records[idx] = { ...records[idx], ...patch };
}

override("WAN-EDGE-MUM-07", {
  firmwareVersion: "17.6.3",
  warrantyEnd: isoFromAnchor(220),
  supportLevel: "24x7x4",
  supportContractId: "SUP-4417",
  knownIssues: [
    {
      id: "KI-7701",
      firmware: "17.6.3",
      summary: "Interface CRC errors under sustained high utilisation",
      fixedIn: "17.6.5",
    },
  ],
});

override("CLD-NODE-PUN-04", {
  endOfSupport: isoFromAnchor(120), // ~4 months out
  endOfSale: isoFromAnchor(-30),
});

override("SBC-BLR-02", {
  warrantyEnd: isoFromAnchor(-140),
  supportLevel: "NBD",
});

for (const id of ["ASW-DEL-01", "ASW-DEL-02"]) {
  override(id, { endOfSupport: isoFromAnchor(-45), lifecycleState: "Pending Retirement" });
}

export const assets: AssetRecord[] = records;
export const assetByCi: Record<string, AssetRecord> = Object.fromEntries(
  assets.map((a) => [a.ciId, a]),
);

/* Software licences */

export const licences: SoftwareLicence[] = [
  {
    id: "LIC-EPAGENT",
    product: "Endpoint protection agent",
    type: "Per-device",
    entitled: 1200,
    consumed: 1180,
    renewalDate: isoFromAnchor(95),
    annualCost: 1_440_000,
    ciIds: ["EP-DEL-2317"],
  },
  {
    id: "LIC-SDWANCTRL",
    product: "SD-WAN controller licence",
    type: "Subscription",
    entitled: 20,
    consumed: 18,
    renewalDate: isoFromAnchor(210),
    annualCost: 2_200_000,
    ciIds: ["WAN-EDGE-MUM-07", "WAN-EDGE-MUM-12", "WAN-EDGE-PUN-03", "WAN-EDGE-BLR-05"],
  },
  {
    id: "LIC-FWTHREAT",
    product: "Firewall threat intelligence subscription",
    type: "Subscription",
    entitled: 4,
    consumed: 4,
    renewalDate: isoFromAnchor(60),
    annualCost: 980_000,
    ciIds: ["FW-DEL-01", "FW-MUM-03"],
  },
  {
    id: "LIC-VOICEREC",
    product: "Voice quality recording licence",
    type: "Per-device",
    entitled: 500,
    consumed: 520,
    renewalDate: isoFromAnchor(150),
    annualCost: 610_000,
    ciIds: ["SBC-BLR-02", "SBC-MUM-01"],
  },
  {
    id: "LIC-WLCCAP",
    product: "Wireless controller AP capacity licence",
    type: "Perpetual",
    entitled: 64,
    consumed: 52,
    renewalDate: isoFromAnchor(365),
    annualCost: 120_000,
    ciIds: ["WLC-PUN-01"],
  },
];

/* Derived helpers */

export function warrantyStatus(ciId: string): "In warranty" | "Out of warranty" | "Unknown" {
  const a = assetByCi[ciId];
  if (!a) return "Unknown";
  return ANCHOR_MS < new Date(`${a.warrantyEnd}T00:00:00Z`).getTime()
    ? "In warranty"
    : "Out of warranty";
}

export function supportStatus(ciId: string): string {
  const a = assetByCi[ciId];
  if (!a) return "No record";
  return a.supportLevel && a.supportLevel !== "None"
    ? `${a.supportLevel} (${a.supportContractId})`
    : "No support contract";
}

/** Days from the dataset anchor to end of support. Negative means already past. */
export function daysToEndOfSupport(ciId: string): number | undefined {
  const a = assetByCi[ciId];
  if (!a?.endOfSupport) return undefined;
  return Math.round((new Date(`${a.endOfSupport}T00:00:00Z`).getTime() - ANCHOR_MS) / DAY_MS);
}

export function assetsBySite() {
  const bySite = new Map<string, AssetRecord[]>();
  for (const a of assets) {
    const siteId = ciById[a.ciId]?.siteId ?? "Unassigned";
    if (!bySite.has(siteId)) bySite.set(siteId, []);
    bySite.get(siteId)!.push(a);
  }
  return bySite;
}

export function licenceUtilisation() {
  return licences.map((l) => ({
    ...l,
    utilisationPct: Math.round((l.consumed / l.entitled) * 1000) / 10,
    overEntitled: l.consumed > l.entitled,
  }));
}

/**
 * Asset risk score, 0-100. Weighted:
 *  - 35% failure likelihood: a live prediction's probability if one targets
 *    this CI, else a telemetry breach score (critical 90 / warn 50 / ok 0).
 *  - 25% lifecycle risk: past or near (within 180 days) end of support,
 *    out of warranty, a known firmware issue.
 *  - 25% business criticality: CI criticality plus customers in its upstream.
 *  - 15% redundancy: a CI with no live backup scores higher.
 */
export function assetRisk(ciId: string, shift = 0): AssetRiskScore {
  const ci = ciById[ciId];
  const asset = assetByCi[ciId];
  const drivers: { label: string; contribution: number }[] = [];
  const round1 = (n: number) => Math.round(n * 10) / 10;

  let failureLikelihood = 0;
  const pred = predictions.find((p) => p.deviceId === ciId);
  if (pred) {
    failureLikelihood = pred.probability;
    drivers.push({
      label: `Predicted failure risk (${pred.id})`,
      contribution: round1(failureLikelihood * 0.35),
    });
  } else {
    let worst = 0;
    for (const spec of seriesFor(ciId)) {
      const b = breachState(spec, shift);
      worst = Math.max(worst, b === "critical" ? 90 : b === "warn" ? 50 : 0);
    }
    failureLikelihood = worst;
    if (worst > 0) {
      drivers.push({ label: "Live telemetry breach", contribution: round1(worst * 0.35) });
    }
  }

  let lifecycle = 0;
  if (asset) {
    const days = daysToEndOfSupport(ciId);
    if (days !== undefined && days < 0) {
      lifecycle += 60;
      drivers.push({ label: "Past end of support", contribution: round1(60 * 0.25) });
    } else if (days !== undefined && days < 180) {
      lifecycle += 35;
      drivers.push({ label: `End of support in ${days} days`, contribution: round1(35 * 0.25) });
    }
    if (warrantyStatus(ciId) === "Out of warranty") {
      lifecycle += 25;
      drivers.push({ label: "Out of warranty", contribution: round1(25 * 0.25) });
    }
    if (asset.knownIssues?.length) {
      lifecycle += 30;
      drivers.push({
        label: `Known issue: ${asset.knownIssues[0].summary}`,
        contribution: round1(30 * 0.25),
      });
    }
    lifecycle = Math.min(100, lifecycle);
  }

  const criticalityPoints =
    ci?.criticality === "Critical" ? 70 : ci?.criticality === "High" ? 45 : 20;
  const dependents = ci ? upstreamOf(ci.id).size : 0;
  const criticality = Math.min(100, criticalityPoints + Math.min(30, dependents * 3));
  drivers.push({
    label: `${ci?.criticality ?? "Standard"} criticality, ${dependents} dependent CIs`,
    contribution: round1(criticality * 0.25),
  });

  const hasBackup = ci?.redundancyGroup ? hasLiveBackup(ciId, new Set()) : false;
  const redundancy = ci?.redundancyGroup ? (hasBackup ? 10 : 70) : 55;
  if (!hasBackup) {
    drivers.push({
      label: ci?.redundancyGroup ? "No live backup available" : "No redundancy group",
      contribution: round1(redundancy * 0.15),
    });
  }

  const score = Math.round(
    failureLikelihood * 0.35 + lifecycle * 0.25 + criticality * 0.25 + redundancy * 0.15,
  );

  drivers.sort((a, b) => b.contribution - a.contribution);
  return { score: Math.max(0, Math.min(100, score)), drivers };
}

/** Plain-English recommendation for the Risk tab. */
export function assetRecommendation(ciId: string): string {
  const asset = assetByCi[ciId];
  const ci = ciById[ciId];
  if (!asset) return "Register asset";
  if (asset.knownIssues?.length) return `Upgrade firmware to ${asset.knownIssues[0].fixedIn}`;
  const days = daysToEndOfSupport(ciId);
  if (days !== undefined && days < 0)
    return "Raise replacement change request (past end of support)";
  if (days !== undefined && days < 180) return "Plan refresh before end of support";
  if (warrantyStatus(ciId) === "Out of warranty") return "Renew support contract or refresh";
  if (ci && !ci.redundancyGroup && (ci.criticality === "Critical" || ci.criticality === "High")) {
    return "Add redundant peer";
  }
  return "Monitor";
}

/** RMA/replacement follow-up shown alongside a recommended action. */
export function assetFollowUpFor(ciId: string): string | undefined {
  const asset = assetByCi[ciId];
  if (!asset) return undefined;
  if (warrantyStatus(ciId) === "In warranty") {
    return `Raise RMA under contract ${asset.supportContractId} after failover (${asset.supportLevel}).`;
  }
  return "Raise replacement change request; device out of warranty.";
}
