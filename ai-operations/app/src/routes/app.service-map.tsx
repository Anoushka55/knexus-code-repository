import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { Search } from "lucide-react";
import { Card, Pill, Sparkline } from "@/components/aiops/primitives";
import { TopologyCanvas, type NodeHealth, type TopoEdge } from "@/components/aiops/topology-canvas";
import { ProblemDrawer } from "@/components/aiops/problem-drawer";
import {
  cis,
  ciById,
  relationships,
  customers,
  customerById,
  sites,
  siteById,
  serviceHealth,
  getProblems,
  blastRadius,
  downstreamOf,
  upstreamOf,
  scenarioById,
  unmanagedCiIds,
  type Problem,
} from "@/lib/aiops";
import { seriesFor, breachState, pointsFor, latestValue } from "@/lib/aiops/telemetry";
import type { CiClass } from "@/lib/aiops/types";
import { useSession } from "@/lib/aiops/session";

export const Route = createFileRoute("/app/service-map")({
  validateSearch: z.object({
    focus: z.string().optional(),
    site: z.string().optional(),
    layer: z.string().optional(),
  }),
  head: () => ({ meta: [{ title: "Service Map — AI Operations" }] }),
  component: ServiceMapPage,
});

const COLUMNS = [
  "Customers",
  "Business Services",
  "Applications & Workloads",
  "Network & Transport",
  "Edge & Security",
  "Sites",
];

const networkClasses: CiClass[] = [
  "Core Switch",
  "Distribution Switch",
  "Access Switch",
  "WAN Edge",
  "Provider Edge",
  "Circuit",
  "Compute Node",
];
const securityClasses: CiClass[] = ["Firewall", "SBC"];
const endpointClasses: CiClass[] = ["Wireless Controller", "Access Point", "Endpoint"];

type LayerKey = "services" | "applications" | "network" | "security" | "endpoints";
const layerDefs: { key: LayerKey; label: string }[] = [
  { key: "services", label: "Services" },
  { key: "applications", label: "Applications" },
  { key: "network", label: "Network" },
  { key: "security", label: "Security" },
  { key: "endpoints", label: "Endpoints" },
];

const criticalityRank: Record<string, number> = { Critical: 0, High: 1, Standard: 2 };

/**
 * `health` is serviceHealth(shift), computed once per render by the caller
 * rather than once per node — this is on the hot path for every toggle.
 */
function ciHealth(
  ciId: string,
  shift: number,
  health: ReturnType<typeof serviceHealth>,
): NodeHealth {
  const ci = ciById[ciId];
  if (!ci) return "ok";

  if (ci.ciClass === "Business Service") {
    const h = health.find((s) => s.serviceId === ci.id);
    if (!h) return "ok";
    return h.status === "Healthy" ? "ok" : h.status === "Degraded" ? "warn" : "critical";
  }

  const relevantIds =
    ci.ciClass === "Application" || ci.ciClass === "Workload"
      ? [...downstreamOf(ci.id)]
      : ci.ciClass === "Site"
        ? relationships
            .filter((r) => r.type === "hosted_at" && r.targetId === ci.id)
            .map((r) => r.sourceId)
        : [ci.id];

  let worst: NodeHealth = "ok";
  for (const id of relevantIds) {
    for (const spec of seriesFor(id)) {
      const b = breachState(spec, shift);
      if (b === "critical") return "critical";
      if (b === "warn") worst = "warn";
    }
  }
  if (worst !== "ok") return worst;

  if (ci.operationalStatus === "Down") return "critical";
  if (ci.operationalStatus === "Degraded") return "warn";
  if (ci.operationalStatus === "Standby") return "standby";
  return "ok";
}

function ServiceMapPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { shift, scenario } = useSession();
  const [query, setQuery] = useState("");
  const [expandedSwitchSites, setExpandedSwitchSites] = useState<Set<string>>(new Set());
  const [layers, setLayers] = useState<Record<LayerKey, boolean>>({
    services: true,
    applications: true,
    network: true,
    security: true,
    endpoints: true,
  });
  const [selectedProblem, setSelectedProblem] = useState<Problem | null>(null);

  const siteFilter = search.site;

  const deviceToProblem = useMemo(() => {
    const map = new Map<string, Problem>();
    for (const p of getProblems(shift).filter((p) => p.status !== "Resolved")) {
      if (!map.has(p.deviceId)) map.set(p.deviceId, p);
    }
    return map;
  }, [shift]);

  const focusedProblem = search.focus
    ? getProblems(shift).find((p) => p.id === search.focus)
    : undefined;
  const focusDeviceId =
    focusedProblem?.deviceId ?? (ciById[search.focus ?? ""] ? search.focus : undefined);

  const [selectedId, setSelectedId] = useState<string | undefined>(focusDeviceId);

  // Demo Mode: bring the focused scenario's device forward, unless the URL
  // already names something more specific.
  useEffect(() => {
    if (search.focus || scenario === "all") return;
    setSelectedId(scenarioById[scenario]?.deviceId);
  }, [scenario, search.focus]);

  const { nodes, edges } = useMemo(
    () =>
      buildGraph({
        siteFilter,
        layers,
        expandedSwitchSites,
        shift,
        deviceToProblem,
      }),
    [siteFilter, layers, expandedSwitchSites, shift, deviceToProblem],
  );

  const selected = selectedId ? ciById[selectedId] : undefined;
  const upstreamIds = selectedId ? upstreamOf(selectedId) : undefined;
  const downstreamIds = selectedId ? downstreamOf(selectedId) : undefined;

  const focusImpact = focusDeviceId
    ? blastRadius([focusDeviceId], { respectRedundancy: true })
    : undefined;

  // The deep-linked blast radius is shown only while the focus device is
  // still the selection. Once the user clicks any other node, fall back to
  // that node's own upstream/downstream — otherwise the highlight would
  // stay stuck on the original incident no matter what you click next.
  const showFocusImpact = Boolean(focusDeviceId) && selectedId === focusDeviceId;

  const searchMatches = query
    ? cis.filter(
        (c) =>
          c.id.toLowerCase().includes(query.toLowerCase()) ||
          c.name.toLowerCase().includes(query.toLowerCase()),
      )
    : [];

  return (
    <div className="p-5 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-navy">Service Map</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Dependencies between customers, services and infrastructure, derived from the CMDB.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a CI by id or name"
              className="h-7 pl-7 pr-2 text-xs bg-background border border-border rounded-sm w-56"
            />
            {searchMatches.length > 0 && (
              <ul className="absolute z-20 top-8 left-0 w-64 bg-surface border border-border rounded-sm shadow max-h-56 overflow-auto">
                {searchMatches.slice(0, 8).map((c) => (
                  <li key={c.id}>
                    <button
                      className="w-full text-left px-2.5 py-1.5 text-xs hover:bg-background"
                      onClick={() => {
                        setSelectedId(c.id);
                        setQuery("");
                      }}
                    >
                      <span className="font-mono text-muted-foreground mr-1.5">{c.id}</span>
                      {c.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <select
            value={siteFilter ?? "all"}
            onChange={(e) =>
              navigate({
                search: (s) => ({
                  ...s,
                  site: e.target.value === "all" ? undefined : e.target.value,
                }),
              })
            }
            className="h-7 text-xs bg-background border border-border rounded-sm px-2"
          >
            <option value="all">All sites</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <div className="inline-flex items-center bg-background border border-border rounded-sm p-0.5">
            {layerDefs.map((l) => (
              <button
                key={l.key}
                onClick={() => setLayers((prev) => ({ ...prev, [l.key]: !prev[l.key] }))}
                className={`px-2 h-6 text-[11px] rounded-sm transition-colors ${
                  layers[l.key]
                    ? "bg-navy text-white"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {focusedProblem && focusImpact && (
        <div className="border border-crimson/40 bg-crimson/5 rounded-md p-3 flex items-center justify-between gap-3">
          <div className="text-xs">
            <span className="font-semibold text-crimson">{focusedProblem.id}</span> ·{" "}
            {focusedProblem.title} · {focusImpact.impactedServiceIds.length} services ·{" "}
            {focusImpact.usersAffected.toLocaleString()} users
          </div>
          <button
            onClick={() => setSelectedProblem(focusedProblem)}
            className="h-7 px-3 text-xs bg-navy text-white rounded-sm hover:bg-blue shrink-0"
          >
            Open problem
          </button>
        </div>
      )}

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 lg:col-span-9">
          <Card>
            <TopologyCanvas
              columns={COLUMNS}
              nodes={nodes}
              edges={edges}
              selectedId={selectedId}
              upstreamIds={showFocusImpact ? new Set(focusImpact?.impactedCiIds) : upstreamIds}
              downstreamIds={downstreamIds}
              onSelect={(id) => {
                if (id.startsWith("SWGRP-")) {
                  setExpandedSwitchSites((prev) => new Set(prev).add(id.slice(6)));
                  return;
                }
                setSelectedId(id);
              }}
              onBadgeClick={(id) => {
                const problem = deviceToProblem.get(id);
                if (problem) setSelectedProblem(problem);
              }}
              height={600}
            />
          </Card>
        </div>

        <div className="col-span-12 lg:col-span-3">
          <Card title={selected ? selected.name : "Select a CI"} subtitle={selected?.ciClass}>
            {!selected && (
              <p className="text-xs text-muted-foreground">
                Click any node to see its details, dependencies and live telemetry.
              </p>
            )}
            {selected && <CiDetails ci={selected} shift={shift} />}
          </Card>
        </div>
      </div>

      {selectedProblem && (
        <ProblemDrawer problem={selectedProblem} onClose={() => setSelectedProblem(null)} />
      )}
    </div>
  );
}

function CiDetails({ ci, shift }: { ci: (typeof cis)[number]; shift: number }) {
  const [showBlast, setShowBlast] = useState(false);
  const up = upstreamOf(ci.id);
  const down = downstreamOf(ci.id);
  const series = seriesFor(ci.id);
  const blast = blastRadius([ci.id], { respectRedundancy: true });

  return (
    <div className="space-y-3 text-xs">
      <dl className="space-y-1.5">
        <Row label="Site">{ci.siteId ? siteById[ci.siteId]?.name : "—"}</Row>
        <Row label="Criticality">{ci.criticality}</Row>
        <Row label="Status">{ci.operationalStatus}</Row>
        {ci.redundancyGroup && (
          <Row label="Redundancy">
            {ci.redundancyGroup} · {ci.role}
          </Row>
        )}
        {ci.capacity && (
          <Row label="Capacity">
            {ci.capacity.baselineUsed}/{ci.capacity.total} {ci.capacity.metric}
          </Row>
        )}
        <Row label="Upstream">{up.size} CIs</Row>
        <Row label="Downstream">{down.size} CIs</Row>
      </dl>

      {ci.capacity && (
        <div className="h-1.5 bg-background rounded-sm border border-border overflow-hidden">
          <div
            className="h-full bg-blue"
            style={{
              width: `${Math.min(100, (ci.capacity.baselineUsed / ci.capacity.total) * 100)}%`,
            }}
          />
        </div>
      )}

      {series.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-border">
          {series.slice(0, 3).map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-muted-foreground">{s.metric}</span>
              <Sparkline data={pointsFor(s, shift).map((p) => p.v)} width={64} height={18} />
              <span className="text-[11px] tabular-nums">{latestValue(s, shift).toFixed(1)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="pt-2 border-t border-border space-y-2">
        <button
          onClick={() => setShowBlast((v) => !v)}
          className="w-full h-7 text-xs border border-border rounded-sm hover:border-navy"
        >
          {showBlast ? "Hide" : "Show"} blast radius if this fails
        </button>
        {showBlast && (
          <div className="border border-border rounded-sm p-2 space-y-1">
            <Pill tone="muted">Simulated</Pill>
            <div className="text-[11px] mt-1">
              {blast.impactedServiceIds.length} services · {blast.impactedCustomerIds.length}{" "}
              customers · {blast.usersAffected.toLocaleString()} users
            </div>
            {blast.absorbedByRedundancy.length > 0 && (
              <div className="text-[11px] text-teal">
                Absorbed by {blast.absorbedByRedundancy[0].backupId}
              </div>
            )}
          </div>
        )}
        <a
          href={`/app/digital-twin?ci=${ci.id}`}
          className="block text-center w-full h-7 leading-7 text-xs border border-border rounded-sm hover:border-navy"
        >
          Open in Digital Twin
        </a>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-2">
      <dt className="text-muted-foreground shrink-0">{label}</dt>
      <dd className="text-right min-w-0">{children}</dd>
    </div>
  );
}

function buildGraph(opts: {
  siteFilter?: string;
  layers: Record<LayerKey, boolean>;
  expandedSwitchSites: Set<string>;
  shift: number;
  deviceToProblem: Map<string, Problem>;
}): { nodes: TopoNode[]; edges: TopoEdge[] } {
  const { siteFilter, layers, expandedSwitchSites, shift, deviceToProblem } = opts;
  const switchClasses: CiClass[] = ["Core Switch", "Distribution Switch", "Access Switch"];
  const health = serviceHealth(shift);

  const includeCi = (ciClass: CiClass) => {
    if (ciClass === "Business Service") return layers.services;
    if (ciClass === "Application" || ciClass === "Workload") return layers.applications;
    if (networkClasses.includes(ciClass)) return layers.network;
    if (securityClasses.includes(ciClass)) return layers.security;
    if (endpointClasses.includes(ciClass)) return layers.endpoints;
    return true;
  };

  const siteScoped = cis.filter((c) => {
    if (c.ciClass === "Site") return true;
    if (c.ciClass === "Business Service") return true;
    if (!siteFilter) return true;
    return c.siteId === siteFilter;
  });

  const switchGroups = new Map<string, string[]>();
  const collapsedSwitchIds = new Set<string>();
  for (const c of siteScoped) {
    if (!switchClasses.includes(c.ciClass) || !c.siteId) continue;
    if (expandedSwitchSites.has(c.siteId)) continue;
    if (!switchGroups.has(c.siteId)) switchGroups.set(c.siteId, []);
    switchGroups.get(c.siteId)!.push(c.id);
    collapsedSwitchIds.add(c.id);
  }

  const columnOf = (ciClass: CiClass): number => {
    if (ciClass === "Business Service") return 1;
    if (ciClass === "Application" || ciClass === "Workload") return 2;
    if (networkClasses.includes(ciClass)) return 3;
    if (securityClasses.includes(ciClass) || endpointClasses.includes(ciClass)) return 4;
    if (ciClass === "Site") return 5;
    return 3;
  };

  const nodes: TopoNode[] = [];

  for (const cust of customers) {
    if (siteFilter && !cust.siteIds.includes(siteFilter)) continue;
    nodes.push({
      id: cust.id,
      column: 0,
      label: cust.name,
      sublabel: cust.segment,
      health: "ok",
    });
  }

  for (const c of siteScoped) {
    if (c.ciClass === "Site") {
      if (siteFilter && c.id !== siteFilter) continue;
      nodes.push({
        id: c.id,
        column: 5,
        label: c.name,
        sublabel: siteById[c.id]?.region,
        health: ciHealth(c.id, shift, health),
      });
      continue;
    }
    if (collapsedSwitchIds.has(c.id)) continue;
    if (!includeCi(c.ciClass)) continue;
    const problem = deviceToProblem.get(c.id);
    const unmanaged = unmanagedCiIds.has(c.id);
    nodes.push({
      id: c.id,
      column: columnOf(c.ciClass),
      label: c.name,
      sublabel: unmanaged ? "Unmanaged" : c.ciClass,
      health: unmanaged ? "unmanaged" : ciHealth(c.id, shift, health),
      redundancyGroup: c.redundancyGroup,
      dashedBorder: unmanaged || c.role === "secondary",
      badge: problem ? problem.severity : undefined,
    });
  }

  if (layers.network) {
    for (const [siteId, memberIds] of switchGroups) {
      if (!includeCi("Access Switch")) continue;
      nodes.push({
        id: `SWGRP-${siteId}`,
        column: 3,
        label: `${siteById[siteId]?.name ?? siteId} switches`,
        sublabel: `${memberIds.length} switches — click to expand`,
        health: "ok",
      });
    }
  }

  const nodeIds = new Set(nodes.map((n) => n.id));
  const resolve = (id: string) => {
    const ci = ciById[id];
    if (ci && collapsedSwitchIds.has(id) && ci.siteId) return `SWGRP-${ci.siteId}`;
    return id;
  };

  const edges: TopoEdge[] = [];
  const seen = new Set<string>();
  for (const r of relationships) {
    if (r.type === "hosted_at") continue;
    const from = resolve(r.sourceId);
    const to = r.type === "serves" && customerById[r.targetId] ? r.targetId : resolve(r.targetId);
    if (from === to) continue;
    if (!nodeIds.has(from) || !nodeIds.has(to)) continue;
    const key = `${from}>${to}>${r.type}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({ id: r.id, from, to, dashed: r.type === "backs_up" });
  }

  nodes.sort((a, b) => {
    if (a.column !== b.column) return a.column - b.column;
    const ra = criticalityRank[ciById[a.id]?.criticality ?? ""] ?? 1;
    const rb = criticalityRank[ciById[b.id]?.criticality ?? ""] ?? 1;
    return ra - rb || a.id.localeCompare(b.id);
  });

  return { nodes, edges };
}
