import type {
  CiCapacity,
  CiClass,
  CiRelationship,
  CiTier,
  ConfigurationItem,
  DomainId,
  RelationshipType,
} from "./types";
import { devices, serviceById, services, sites } from "./catalog";

/**
 * CMDB: configuration items (CIs) and the typed relationships between them.
 * This is the foundation every later feature (service map, blast radius,
 * asset management, discovery, change correlation, the digital twin) reads
 * from. Nothing here is time-varying; it is a static topology snapshot.
 *
 * CALIBRATION TABLE
 * ------------------
 * Impact is computed by traversing this graph (graph.ts) and summing the
 * `usersServed` on "serves" edges reachable from a problem's device, filtered
 * to the problem's site. These edges are tuned so the computed total exactly
 * reproduces the `usersAffected` figure already recorded in problems.ts.
 *
 *   INC-4417 (Mumbai-01): A×SDWAN 1200 + A×MPLS 150 + A×SFLO 110
 *                         + C×SDWAN 200 + C×MPLS 180            = 1,840
 *   INC-4416 (Mumbai-01): C×MPLS 180                             =   180
 *   INC-4420 (Pune-02):   A×MCLOUD 480 + D×CCONN 250             =   730
 *   INC-4418 (Delhi-04):  C×MFW 20 + C×SOC 15 + C×EPS 12 + F×MFW 15 =  62
 *   INC-4419 (Bengaluru-03): B×SIP 180 + E×SIP 140 + B×EVOICE 90  =   410
 *   INC-4421 (Pune-02):   D×MWIFI 260                             =   260
 *
 * WAN failover calibration (twin.ts, Prompt 9):
 *   CKT-MUM-01-PRI baseline 590/1000 Mbps (59%), CKT-MUM-05-SEC baseline
 *   200/1000 Mbps (20%). Failover sums load onto the secondary: 790/1000 =
 *   79% ("about 78%"). With +20% load growth: 790*1.2 = 948/1000 = 94.8%
 *   ("about 95%").
 */

let relSeq = 0;
function rel(
  sourceId: string,
  targetId: string,
  type: RelationshipType,
  extra: Partial<Omit<CiRelationship, "id" | "sourceId" | "targetId" | "type">> = {},
): CiRelationship {
  relSeq += 1;
  return { id: `REL-${String(relSeq).padStart(4, "0")}`, sourceId, targetId, type, ...extra };
}

function ci(
  id: string,
  name: string,
  ciClass: CiClass,
  tier: CiTier,
  domainId: DomainId,
  opts: Partial<ConfigurationItem> = {},
): ConfigurationItem {
  return {
    id,
    name,
    ciClass,
    tier,
    domainId,
    serviceIds: [],
    criticality: "Standard",
    operationalStatus: "Operational",
    ...opts,
  };
}

/* ---------------------------------------------------------------------- */
/* 1. CIs for every existing device (identical ids, so lookups still work) */
/* ---------------------------------------------------------------------- */

const deviceClass: Record<string, CiClass> = {
  "MPLS-PE-MUM-02": "Provider Edge",
};

const deviceCriticality: Record<string, ConfigurationItem["criticality"]> = {
  "WAN-EDGE-MUM-07": "Critical",
  "WAN-EDGE-MUM-12": "High",
  "WAN-EDGE-PUN-03": "High",
  "WAN-EDGE-BLR-05": "High",
  "MPLS-PE-MUM-02": "High",
  "CLD-NODE-PUN-04": "Critical",
  "CLD-NODE-PUN-05": "High",
  "CLD-NODE-BLR-02": "Standard",
  "SBC-BLR-02": "High",
  "SBC-MUM-01": "High",
  "WLC-PUN-01": "High",
  "FW-DEL-01": "Critical",
  "FW-MUM-03": "Critical",
  "EP-DEL-2291": "Standard",
  "EP-DEL-2317": "Standard",
};

const deviceStatus: Record<string, ConfigurationItem["operationalStatus"]> = {
  "WAN-EDGE-MUM-07": "Degraded",
  "CLD-NODE-PUN-04": "Degraded",
  "MPLS-PE-MUM-02": "Degraded",
  "EP-DEL-2291": "Degraded",
  "SBC-BLR-02": "Degraded",
  "WLC-PUN-01": "Degraded",
};

const deviceRedundancy: Record<string, { group: string; role: "primary" | "secondary" }> = {
  "WAN-EDGE-MUM-07": { group: "RG-MUM-WAN-EDGE", role: "primary" },
  "WAN-EDGE-MUM-12": { group: "RG-MUM-WAN-EDGE", role: "secondary" },
  "CLD-NODE-PUN-04": { group: "RG-PUN-CLOUD", role: "primary" },
  "CLD-NODE-PUN-05": { group: "RG-PUN-CLOUD", role: "secondary" },
  "SBC-BLR-02": { group: "RG-SBC-VOICE", role: "primary" },
  "SBC-MUM-01": { group: "RG-SBC-VOICE", role: "secondary" },
};

const deviceCapacity: Record<string, CiCapacity> = {
  "WAN-EDGE-MUM-07": { metric: "bandwidth_mbps", total: 1000, baselineUsed: 590 },
  "WAN-EDGE-MUM-12": { metric: "bandwidth_mbps", total: 1000, baselineUsed: 200 },
  "WAN-EDGE-PUN-03": { metric: "bandwidth_mbps", total: 500, baselineUsed: 240 },
  "WAN-EDGE-BLR-05": { metric: "bandwidth_mbps", total: 500, baselineUsed: 210 },
  "CLD-NODE-PUN-04": { metric: "cpu_cores", total: 64, baselineUsed: 29 },
  "CLD-NODE-PUN-05": { metric: "cpu_cores", total: 64, baselineUsed: 28 },
  "CLD-NODE-BLR-02": { metric: "cpu_cores", total: 64, baselineUsed: 25 },
};

const deviceCis: ConfigurationItem[] = devices.map((d) => {
  const svc = serviceById[d.serviceId];
  const ciClass = deviceClass[d.id] ?? (d.type as CiClass);
  const tier: CiTier =
    d.type === "Compute Node"
      ? "compute"
      : d.type === "Firewall"
        ? "security"
        : d.type === "Endpoint"
          ? "endpoint"
          : d.type === "SBC" || d.type === "Wireless Controller"
            ? "edge"
            : "network";
  const redundancy = deviceRedundancy[d.id];
  return ci(d.id, d.name, ciClass, tier, svc?.domainId ?? "infrastructure", {
    siteId: d.siteId,
    serviceIds: [d.serviceId],
    criticality: deviceCriticality[d.id] ?? "Standard",
    operationalStatus: deviceStatus[d.id] ?? "Operational",
    redundancyGroup: redundancy?.group,
    role: redundancy?.role,
    capacity: deviceCapacity[d.id],
    tags: ["estate"],
  });
});

/* ---------------------------------------------------------------------- */
/* 2. Business service CIs                                                */
/* ---------------------------------------------------------------------- */

const businessServiceCis: ConfigurationItem[] = services.map((s) =>
  ci(s.id, s.name, "Business Service", "service", s.domainId, {
    serviceIds: [s.id],
    criticality: s.criticality,
  }),
);

/* ---------------------------------------------------------------------- */
/* 3. Site CIs                                                            */
/* ---------------------------------------------------------------------- */

const siteCis: ConfigurationItem[] = sites.map((s) =>
  ci(s.id, s.name, "Site", "edge", "infrastructure", { siteId: s.id, criticality: "Standard" }),
);

/* ---------------------------------------------------------------------- */
/* 4. Applications and workloads                                         */
/* ---------------------------------------------------------------------- */

interface AppDef {
  id: string;
  name: string;
  domainId: DomainId;
  siteId: string;
  dependsOn: string;
  serves: { customerId: string; users: number };
  criticality?: ConfigurationItem["criticality"];
}

const appDefs: AppDef[] = [
  {
    id: "APP-CBBA",
    name: "Enterprise-A Core Banking Branch Access",
    domainId: "connectivity",
    siteId: "Mumbai-01",
    dependsOn: "SVC-SDWAN",
    serves: { customerId: "Enterprise-A", users: 1200 },
    criticality: "Critical",
  },
  {
    id: "APP-A-MPLS-MUM01",
    name: "Enterprise-A MPLS Branch Access (Mumbai-01)",
    domainId: "connectivity",
    siteId: "Mumbai-01",
    // Carried over the SD-WAN overlay, not the dedicated provider edge — see
    // the explicit relationship override below.
    dependsOn: "SVC-MPLS",
    serves: { customerId: "Enterprise-A", users: 150 },
  },
  {
    id: "APP-SFLO-CC",
    name: "Enterprise-A Contact Centre (Smartflo)",
    domainId: "communication",
    siteId: "Mumbai-01",
    dependsOn: "SVC-SFLO",
    serves: { customerId: "Enterprise-A", users: 110 },
    criticality: "High",
  },
  {
    id: "APP-C-SDWAN-MUM01",
    name: "Enterprise-C SD-WAN Branch Access (Mumbai-01)",
    domainId: "connectivity",
    siteId: "Mumbai-01",
    dependsOn: "SVC-SDWAN",
    serves: { customerId: "Enterprise-C", users: 200 },
  },
  {
    id: "APP-C-MPLS-MUM01",
    name: "Enterprise-C MPLS Branch Access (Mumbai-01)",
    domainId: "connectivity",
    siteId: "Mumbai-01",
    dependsOn: "SVC-MPLS",
    serves: { customerId: "Enterprise-C", users: 180 },
  },
  {
    id: "APP-A-MCLOUD-PUN02",
    name: "Enterprise-A Managed Cloud Access (Pune-02)",
    domainId: "cloud",
    siteId: "Pune-02",
    dependsOn: "SVC-MCLOUD",
    serves: { customerId: "Enterprise-A", users: 480 },
    criticality: "Critical",
  },
  {
    id: "APP-D-CCONN-PUN02",
    name: "Enterprise-D Cloud Connect Access (Pune-02)",
    domainId: "cloud",
    siteId: "Pune-02",
    dependsOn: "SVC-CCONN",
    serves: { customerId: "Enterprise-D", users: 250 },
    criticality: "High",
  },
  {
    id: "APP-C-MFW-DEL04",
    name: "Enterprise-C Managed Firewall Access (Delhi-04)",
    domainId: "security",
    siteId: "Delhi-04",
    dependsOn: "SVC-MFW",
    serves: { customerId: "Enterprise-C", users: 20 },
  },
  {
    id: "APP-C-SOC-DEL04",
    name: "Enterprise-C SOC Monitoring Access (Delhi-04)",
    domainId: "security",
    siteId: "Delhi-04",
    dependsOn: "SVC-SOC",
    serves: { customerId: "Enterprise-C", users: 15 },
  },
  {
    id: "APP-C-EPS-DEL04",
    name: "Enterprise-C Endpoint Security Access (Delhi-04)",
    domainId: "security",
    siteId: "Delhi-04",
    dependsOn: "SVC-EPS",
    serves: { customerId: "Enterprise-C", users: 12 },
  },
  {
    id: "APP-F-MFW-DEL04",
    name: "Enterprise-F Managed Firewall Access (Delhi-04)",
    domainId: "security",
    siteId: "Delhi-04",
    dependsOn: "SVC-MFW",
    serves: { customerId: "Enterprise-F", users: 15 },
  },
  {
    id: "APP-B-SIP-BLR03",
    name: "Enterprise-B SIP Trunk Access (Bengaluru-03)",
    domainId: "communication",
    siteId: "Bengaluru-03",
    dependsOn: "SVC-SIP",
    serves: { customerId: "Enterprise-B", users: 180 },
  },
  {
    id: "APP-E-SIP-BLR03",
    name: "Enterprise-E SIP Trunk Access (Bengaluru-03)",
    domainId: "communication",
    siteId: "Bengaluru-03",
    dependsOn: "SVC-SIP",
    serves: { customerId: "Enterprise-E", users: 140 },
  },
  {
    id: "APP-B-EVOICE-BLR03",
    name: "Enterprise-B Enterprise Voice Access (Bengaluru-03)",
    domainId: "communication",
    siteId: "Bengaluru-03",
    dependsOn: "SVC-EVOICE",
    serves: { customerId: "Enterprise-B", users: 90 },
  },
  {
    id: "APP-D-MWIFI-PUN02",
    name: "Enterprise-D Managed Wi-Fi Access (Pune-02)",
    domainId: "infrastructure",
    siteId: "Pune-02",
    dependsOn: "SVC-MWIFI",
    serves: { customerId: "Enterprise-D", users: 260 },
  },
  {
    id: "APP-F-SDWAN-KOL08",
    name: "Enterprise-F SD-WAN Branch Access (Kolkata-08)",
    domainId: "connectivity",
    siteId: "Kolkata-08",
    dependsOn: "SVC-SDWAN",
    serves: { customerId: "Enterprise-F", users: 220 },
  },
];

const appCis: ConfigurationItem[] = appDefs.map((a) =>
  ci(a.id, a.name, "Application", "application", a.domainId, {
    siteId: a.siteId,
    serviceIds: [a.dependsOn],
    criticality: a.criticality ?? "Standard",
  }),
);

const workloadCis: ConfigurationItem[] = [
  ci("WRK-ORDER-PROC", "Order Processing Workload", "Workload", "application", "cloud", {
    siteId: "Pune-02",
    serviceIds: ["SVC-MCLOUD"],
    criticality: "Critical",
  }),
];

/* ---------------------------------------------------------------------- */
/* 5. Network switch hierarchies                                         */
/* ---------------------------------------------------------------------- */

interface SwitchPlan {
  siteCode: string;
  siteId: string;
  coreCount: 0 | 2;
  distCount: 1 | 2;
  accessCount: number;
}

const switchPlans: SwitchPlan[] = [
  { siteCode: "MUM", siteId: "Mumbai-01", coreCount: 2, distCount: 2, accessCount: 4 },
  { siteCode: "PUN", siteId: "Pune-02", coreCount: 2, distCount: 2, accessCount: 3 },
  { siteCode: "BLR", siteId: "Bengaluru-03", coreCount: 2, distCount: 2, accessCount: 3 },
  { siteCode: "DEL", siteId: "Delhi-04", coreCount: 2, distCount: 2, accessCount: 4 },
  { siteCode: "MUM5", siteId: "Mumbai-05", coreCount: 0, distCount: 1, accessCount: 2 },
  { siteCode: "HYD", siteId: "Hyderabad-06", coreCount: 0, distCount: 1, accessCount: 2 },
  { siteCode: "CHE", siteId: "Chennai-07", coreCount: 0, distCount: 1, accessCount: 2 },
  { siteCode: "KOL", siteId: "Kolkata-08", coreCount: 0, distCount: 1, accessCount: 2 },
];

const switchCis: ConfigurationItem[] = [];
const switchRels: CiRelationship[] = [];

for (const plan of switchPlans) {
  const coreIds: string[] = [];
  const distIds: string[] = [];

  for (let i = 1; i <= plan.coreCount; i++) {
    const id = `CSW-${plan.siteCode}-${String(i).padStart(2, "0")}`;
    coreIds.push(id);
    switchCis.push(
      ci(id, id, "Core Switch", "network", "infrastructure", {
        siteId: plan.siteId,
        criticality: "Critical",
        redundancyGroup: `RG-${plan.siteCode}-CORE`,
        role: i === 1 ? "primary" : "secondary",
        capacity: { metric: "ports", total: 96, baselineUsed: 40 },
      }),
    );
  }

  for (let i = 1; i <= plan.distCount; i++) {
    const id = `DSW-${plan.siteCode}-${String(i).padStart(2, "0")}`;
    distIds.push(id);
    switchCis.push(
      ci(id, id, "Distribution Switch", "network", "infrastructure", {
        siteId: plan.siteId,
        criticality: "High",
        redundancyGroup: plan.distCount > 1 ? `RG-${plan.siteCode}-DIST` : undefined,
        role: plan.distCount > 1 ? (i === 1 ? "primary" : "secondary") : undefined,
        capacity: { metric: "ports", total: 96, baselineUsed: 54 },
      }),
    );
    for (const coreId of coreIds) {
      switchRels.push(rel(id, coreId, "uplinks_to"));
    }
  }

  for (let i = 1; i <= plan.accessCount; i++) {
    const id = `ASW-${plan.siteCode}-${String(i).padStart(2, "0")}`;
    switchCis.push(
      ci(id, id, "Access Switch", "network", "infrastructure", {
        siteId: plan.siteId,
        criticality: "Standard",
        capacity: { metric: "ports", total: 48, baselineUsed: 30 },
      }),
    );
    const upstream = distIds[(i - 1) % distIds.length];
    switchRels.push(rel(id, upstream, "uplinks_to"));
  }
}

/* ---------------------------------------------------------------------- */
/* 6. Circuits and the shared transport segment                          */
/* ---------------------------------------------------------------------- */

const circuitCis: ConfigurationItem[] = [
  ci("CKT-MUM-01-PRI", "CKT-MUM-01-PRI", "Circuit", "transport", "connectivity", {
    siteId: "Mumbai-01",
    serviceIds: ["SVC-SDWAN"],
    criticality: "Critical",
    redundancyGroup: "RG-MUM-WAN",
    role: "primary",
    capacity: { metric: "bandwidth_mbps", total: 1000, baselineUsed: 590 },
  }),
  ci("CKT-MUM-05-SEC", "CKT-MUM-05-SEC", "Circuit", "transport", "connectivity", {
    siteId: "Mumbai-05",
    serviceIds: ["SVC-SDWAN"],
    criticality: "High",
    redundancyGroup: "RG-MUM-WAN",
    role: "secondary",
    capacity: { metric: "bandwidth_mbps", total: 1000, baselineUsed: 200 },
  }),
  ci("CKT-PUN-01-PRI", "CKT-PUN-01-PRI", "Circuit", "transport", "connectivity", {
    siteId: "Pune-02",
    serviceIds: ["SVC-SDWAN"],
    criticality: "High",
    role: "primary",
    capacity: { metric: "bandwidth_mbps", total: 500, baselineUsed: 240 },
  }),
  ci("CKT-BLR-01-PRI", "CKT-BLR-01-PRI", "Circuit", "transport", "connectivity", {
    siteId: "Bengaluru-03",
    serviceIds: ["SVC-SDWAN"],
    criticality: "High",
    role: "primary",
    capacity: { metric: "bandwidth_mbps", total: 500, baselineUsed: 210 },
  }),
  ci(
    "TRANSPORT-SEG-MUM-W1",
    "Upstream Transport Segment W1 (Mumbai)",
    "Circuit",
    "transport",
    "connectivity",
    { siteId: "Mumbai-01", criticality: "High" },
  ),
];

/* ---------------------------------------------------------------------- */
/* 7. Wireless access points                                             */
/* ---------------------------------------------------------------------- */

const apCis: ConfigurationItem[] = [1, 2, 3].map((i) =>
  ci(
    `AP-PUN-${String(i).padStart(2, "0")}`,
    `AP-PUN-${String(i).padStart(2, "0")}`,
    "Access Point",
    "edge",
    "infrastructure",
    { siteId: "Pune-02", serviceIds: ["SVC-MWIFI"], criticality: "Standard" },
  ),
);

/* ---------------------------------------------------------------------- */
/* Assemble all CIs                                                       */
/* ---------------------------------------------------------------------- */

export const cis: ConfigurationItem[] = [
  ...deviceCis,
  ...businessServiceCis,
  ...siteCis,
  ...appCis,
  ...workloadCis,
  ...switchCis,
  ...circuitCis,
  ...apCis,
];

export const ciById: Record<string, ConfigurationItem> = Object.fromEntries(
  cis.map((c) => [c.id, c]),
);

/* ---------------------------------------------------------------------- */
/* Relationships                                                          */
/* ---------------------------------------------------------------------- */

const explicitRels: CiRelationship[] = [
  /* Enterprise-A core banking over SD-WAN -> primary WAN path -> circuit */
  rel("APP-CBBA", "SVC-SDWAN", "depends_on"),
  /*
   * MPLS/VPN access is split by customer architecture, not by the shared
   * business service, so blast radius from each device stays exact:
   *  - Enterprise-A's MPLS traffic is carried over the SD-WAN overlay, so it
   *    depends directly on WAN-EDGE-MUM-07 (reachable from INC-4417, not
   *    INC-4416).
   *  - Enterprise-C's MPLS traffic is dedicated and crosses both the edge
   *    router and the provider edge, so it depends on both (reachable from
   *    both INC-4417 and INC-4416, matching the recorded user counts).
   */
  rel("APP-A-MPLS-MUM01", "WAN-EDGE-MUM-07", "depends_on"),
  rel("APP-C-MPLS-MUM01", "WAN-EDGE-MUM-07", "depends_on"),
  rel("APP-C-MPLS-MUM01", "MPLS-PE-MUM-02", "depends_on"),
  rel("APP-SFLO-CC", "SVC-SFLO", "depends_on"),
  rel("APP-C-SDWAN-MUM01", "SVC-SDWAN", "depends_on"),
  rel("APP-A-MCLOUD-PUN02", "SVC-MCLOUD", "depends_on"),
  rel("APP-D-CCONN-PUN02", "SVC-CCONN", "depends_on"),
  rel("APP-C-MFW-DEL04", "SVC-MFW", "depends_on"),
  rel("APP-C-SOC-DEL04", "SVC-SOC", "depends_on"),
  rel("APP-C-EPS-DEL04", "SVC-EPS", "depends_on"),
  rel("APP-F-MFW-DEL04", "SVC-MFW", "depends_on"),
  rel("APP-B-SIP-BLR03", "SVC-SIP", "depends_on"),
  rel("APP-E-SIP-BLR03", "SVC-SIP", "depends_on"),
  rel("APP-B-EVOICE-BLR03", "SVC-EVOICE", "depends_on"),
  rel("APP-D-MWIFI-PUN02", "SVC-MWIFI", "depends_on"),
  rel("APP-F-SDWAN-KOL08", "DSW-KOL-01", "depends_on"),
  rel("SVC-SDWAN", "DSW-KOL-01", "depends_on"),

  /* Business services -> infrastructure */
  rel("SVC-SDWAN", "WAN-EDGE-MUM-07", "depends_on"),
  rel("SVC-SDWAN", "WAN-EDGE-MUM-12", "depends_on"),
  rel("SVC-SDWAN", "WAN-EDGE-PUN-03", "depends_on"),
  rel("SVC-SDWAN", "WAN-EDGE-BLR-05", "depends_on"),
  rel("SVC-MPLS", "MPLS-PE-MUM-02", "depends_on"),
  rel("SVC-MPLS", "WAN-EDGE-MUM-07", "depends_on"),
  rel("SVC-SFLO", "SVC-SDWAN", "depends_on"),
  rel("SVC-SFLO", "SBC-MUM-01", "depends_on"),
  rel("SVC-MCLOUD", "WRK-ORDER-PROC", "depends_on"),
  rel("SVC-MCLOUD", "CLD-NODE-BLR-02", "depends_on"),
  rel("SVC-CCONN", "SVC-MCLOUD", "depends_on"),
  rel("SVC-BDR", "CLD-NODE-BLR-02", "depends_on"),
  rel("SVC-MFW", "FW-DEL-01", "depends_on"),
  rel("SVC-MFW", "FW-MUM-03", "depends_on"),
  rel("SVC-MFW", "EP-DEL-2291", "depends_on"),
  rel("SVC-SOC", "EP-DEL-2291", "depends_on"),
  rel("SVC-SOC", "FW-DEL-01", "depends_on"),
  rel("SVC-EPS", "EP-DEL-2291", "depends_on"),
  rel("SVC-EPS", "EP-DEL-2317", "depends_on"),
  rel("SVC-SIP", "SBC-BLR-02", "depends_on"),
  rel("SVC-EVOICE", "SVC-SIP", "depends_on"),
  rel("SVC-EVOICE", "SBC-MUM-01", "depends_on"),
  rel("SVC-MWIFI", "WLC-PUN-01", "depends_on"),
  rel("SVC-ILL", "WAN-EDGE-PUN-03", "depends_on"),
  rel("SVC-SMARTNET", "WAN-EDGE-PUN-03", "depends_on"),

  /* Workload placement */
  rel("WRK-ORDER-PROC", "CLD-NODE-PUN-04", "runs_on"),
  rel("WRK-ORDER-PROC", "CLD-NODE-PUN-05", "runs_on"),

  /* WAN edges, circuits and the shared transport segment */
  rel("WAN-EDGE-MUM-07", "CKT-MUM-01-PRI", "uplinks_to"),
  rel("WAN-EDGE-MUM-12", "CKT-MUM-05-SEC", "uplinks_to"),
  rel("WAN-EDGE-PUN-03", "CKT-PUN-01-PRI", "uplinks_to"),
  rel("WAN-EDGE-BLR-05", "CKT-BLR-01-PRI", "uplinks_to"),
  rel("CKT-MUM-05-SEC", "CKT-MUM-01-PRI", "backs_up"),
  rel("WAN-EDGE-MUM-12", "WAN-EDGE-MUM-07", "backs_up"),
  rel("CLD-NODE-PUN-05", "CLD-NODE-PUN-04", "backs_up"),
  rel("SBC-MUM-01", "SBC-BLR-02", "backs_up"),
  rel("CKT-MUM-01-PRI", "TRANSPORT-SEG-MUM-W1", "connects_to"),
  rel("MPLS-PE-MUM-02", "TRANSPORT-SEG-MUM-W1", "connects_to"),

  /* Security perimeter */
  rel("FW-DEL-01", "ASW-DEL-01", "protects"),
  rel("FW-DEL-01", "ASW-DEL-02", "protects"),
  rel("FW-DEL-01", "ASW-DEL-03", "protects"),
  rel("FW-DEL-01", "ASW-DEL-04", "protects"),
  rel("EP-DEL-2291", "ASW-DEL-01", "connects_to"),
  rel("EP-DEL-2317", "ASW-DEL-02", "connects_to"),

  /* Wireless */
  rel("WLC-PUN-01", "AP-PUN-01", "serves"),
  rel("WLC-PUN-01", "AP-PUN-02", "serves"),
  rel("WLC-PUN-01", "AP-PUN-03", "serves"),
];

const servesRels: CiRelationship[] = appDefs.map((a) =>
  rel(a.id, a.serves.customerId, "serves", {
    usersServed: a.serves.users,
    customerId: a.serves.customerId,
  }),
);

/** Every CI with a site is hosted at it. */
const hostedAtRels: CiRelationship[] = cis
  .filter((c) => c.siteId && c.ciClass !== "Site")
  .map((c) => rel(c.id, c.siteId as string, "hosted_at"));

export const relationships: CiRelationship[] = [
  ...explicitRels,
  ...servesRels,
  ...switchRels,
  ...hostedAtRels,
];

/* ---------------------------------------------------------------------- */
/* Lookups                                                                 */
/* ---------------------------------------------------------------------- */

export function relationshipsFrom(id: string) {
  return relationships.filter((r) => r.sourceId === id);
}

export function relationshipsTo(id: string) {
  return relationships.filter((r) => r.targetId === id);
}

export function cisAtSite(siteId: string) {
  return cis.filter((c) => c.siteId === siteId);
}

export function cisForService(serviceId: string) {
  return cis.filter((c) => c.serviceIds.includes(serviceId));
}
