import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { z } from "zod";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  ResponsiveContainer,
  ReferenceLine,
  Tooltip,
} from "recharts";
import { Boxes } from "lucide-react";
import { Card, Pill } from "@/components/aiops/primitives";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TopologyCanvas, type TopoEdge, type TopoNode } from "@/components/aiops/topology-canvas";
import {
  cis,
  ciById,
  relationships,
  recommendedActions,
  simulate,
  singlePointsOfFailure,
  capacityForecast,
  preCheck,
  siteById,
  sites,
  type CiClass,
} from "@/lib/aiops";

export const Route = createFileRoute("/app/digital-twin")({
  validateSearch: z.object({
    ci: z.string().optional(),
    scenario: z.enum(["failure", "capacity", "spof", "precheck"]).optional(),
  }),
  head: () => ({ meta: [{ title: "Digital Twin — AI Operations" }] }),
  component: DigitalTwinPage,
});

const twinClasses: CiClass[] = [
  "WAN Edge",
  "Provider Edge",
  "Circuit",
  "Core Switch",
  "Distribution Switch",
  "Access Switch",
  "Compute Node",
  "Firewall",
  "SBC",
  "Wireless Controller",
];

const presets: { label: string; failed: string[] }[] = [
  { label: "Mumbai primary WAN fails", failed: ["WAN-EDGE-MUM-07"] },
  { label: "Both Mumbai WAN paths fail", failed: ["WAN-EDGE-MUM-07", "WAN-EDGE-MUM-12"] },
  { label: "Pune compute node fails", failed: ["CLD-NODE-PUN-04"] },
  { label: "Delhi firewall fails", failed: ["FW-DEL-01"] },
];

function DigitalTwinPage() {
  const search = Route.useSearch();
  const [tab, setTab] = useState(search.scenario ?? "failure");
  const [failedIds, setFailedIds] = useState<Set<string>>(new Set(search.ci ? [search.ci] : []));
  const [degradedIds, setDegradedIds] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | undefined>(search.ci);
  const [growthPct, setGrowthPct] = useState(0);
  const [forecastCi, setForecastCi] = useState("CKT-MUM-05-SEC");
  const [addUserSite, setAddUserSite] = useState("");
  const [addUserCount, setAddUserCount] = useState(0);

  const addedUsers = useMemo(
    () => (addUserSite && addUserCount > 0 ? [{ siteId: addUserSite, count: addUserCount }] : []),
    [addUserSite, addUserCount],
  );

  const result = useMemo(
    () =>
      simulate({
        failedCiIds: [...failedIds],
        degradedCiIds: [...degradedIds],
        loadGrowthPct: growthPct,
        addedUsers,
      }),
    [failedIds, degradedIds, growthPct, addedUsers],
  );

  const { nodes, edges } = useMemo(
    () => buildTwinGraph(failedIds, degradedIds),
    [failedIds, degradedIds],
  );

  const toggleFailed = (id: string) => {
    setSelectedId(id);
    setFailedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else {
        next.add(id);
        if (degradedIds.has(id)) {
          setDegradedIds((d) => {
            const n = new Set(d);
            n.delete(id);
            return n;
          });
        }
      }
      return next;
    });
  };

  const reset = () => {
    setFailedIds(new Set());
    setDegradedIds(new Set());
    setSelectedId(undefined);
  };

  return (
    <div className="p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Boxes className="w-5 h-5 text-navy" />
        <div>
          <h1 className="text-lg font-semibold text-navy">Digital Twin</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Simulation model built from CMDB topology, capacity and live telemetry. No changes are
            made to the network.
          </p>
        </div>
        <Pill tone="muted">Simulated</Pill>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList>
          <TabsTrigger value="failure">Failure simulation</TabsTrigger>
          <TabsTrigger value="capacity">Capacity what-if</TabsTrigger>
          <TabsTrigger value="spof">Single points of failure</TabsTrigger>
          <TabsTrigger value="precheck">Remediation pre-check</TabsTrigger>
        </TabsList>

        <TabsContent value="failure">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {presets.map((p) => (
              <button
                key={p.label}
                onClick={() => {
                  setFailedIds(new Set(p.failed));
                  setDegradedIds(new Set());
                  setSelectedId(p.failed[0]);
                }}
                className="h-7 px-2.5 text-[11px] border border-border rounded-sm hover:border-navy"
              >
                {p.label}
              </button>
            ))}
            <button
              onClick={reset}
              className="h-7 px-2.5 text-[11px] border border-border rounded-sm hover:border-crimson text-crimson ml-auto"
            >
              Reset
            </button>
          </div>

          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 lg:col-span-8">
              <Card>
                <p className="text-[11px] text-muted-foreground mb-2">
                  Click a node to toggle it Failed. Shift-click (or use the button below) to mark it
                  Degraded instead.
                </p>
                <TopologyCanvas
                  columns={[
                    "",
                    "Business Services",
                    "",
                    "Network & Transport",
                    "Edge & Security",
                    "",
                  ]}
                  nodes={nodes}
                  edges={edges}
                  selectedId={selectedId}
                  onSelect={toggleFailed}
                  height={520}
                />
              </Card>
            </div>
            <div className="col-span-12 lg:col-span-4 space-y-3">
              <Card title="Impact" subtitle="respectRedundancy: true">
                <dl className="space-y-1.5 text-xs">
                  <Row label="Services impacted">{result.impact.impactedServiceIds.length}</Row>
                  <Row label="Customers impacted">{result.impact.impactedCustomerIds.length}</Row>
                  <Row label="Users affected">{result.impact.usersAffected.toLocaleString()}</Row>
                </dl>
              </Card>
              <Card title="Failovers">
                {result.failovers.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No CIs marked failed.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {result.failovers.map((f, i) => (
                      <li key={i} className="text-[11px]">
                        <Pill tone={f.success ? "teal" : "crimson"}>
                          {f.success ? "Failover OK" : "Failover failed"}
                        </Pill>{" "}
                        <span className="font-mono">{f.failedId}</span> → {f.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
              <Card title="Narrative">
                <ul className="space-y-1.5 text-xs list-disc pl-4">
                  {result.narrative.length === 0 ? (
                    <li className="list-none pl-0 text-muted-foreground">
                      Toggle a node to see what happens.
                    </li>
                  ) : (
                    result.narrative.map((n, i) => <li key={i}>{n}</li>)
                  )}
                </ul>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="capacity">
          <div className="grid grid-cols-12 gap-4">
            <div className="col-span-12 lg:col-span-7">
              <Card title="Load growth">
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={growthPct}
                  onChange={(e) => setGrowthPct(Number(e.target.value))}
                  className="w-full"
                />
                <div className="text-xs mt-1">{growthPct}% growth applied across the estate</div>
              </Card>

              <Card title="Add users at a site" className="mt-3">
                <div className="flex items-center gap-2">
                  <select
                    value={addUserSite}
                    onChange={(e) => setAddUserSite(e.target.value)}
                    className="h-7 text-xs bg-background border border-border rounded-sm px-2"
                  >
                    <option value="">Select a site</option>
                    {sites.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    value={addUserCount}
                    onChange={(e) => setAddUserCount(Number(e.target.value))}
                    className="h-7 w-24 text-xs bg-background border border-border rounded-sm px-2"
                    placeholder="Users"
                  />
                </div>
              </Card>

              <Card title="Utilisation" className="mt-3">
                <ul className="space-y-2">
                  {result.utilisation.map((u) => (
                    <li key={u.ciId}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <button
                          onClick={() => setForecastCi(u.ciId)}
                          className="font-mono text-blue hover:underline"
                        >
                          {u.ciId}
                        </button>
                        <span className="tabular-nums">{u.simulatedPct}%</span>
                      </div>
                      <div className="h-1.5 bg-background rounded-sm border border-border overflow-hidden">
                        <div
                          className={`h-full ${
                            u.status === "Overloaded"
                              ? "bg-crimson"
                              : u.status === "Critical"
                                ? "bg-crimson"
                                : u.status === "Warning"
                                  ? "bg-amber"
                                  : "bg-teal"
                          }`}
                          style={{ width: `${Math.min(100, u.simulatedPct)}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>

            <div className="col-span-12 lg:col-span-5">
              <Card title="Capacity forecast" subtitle={forecastCi}>
                <CapacityForecastChart ciId={forecastCi} />
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="spof">
          <Card
            subtitle={`${singlePointsOfFailure().length} CIs whose failure still reaches a Critical service`}
          >
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-wide text-muted-foreground border-b border-border">
                  <th className="py-2 pr-2">CI</th>
                  <th className="py-2 pr-2">Class</th>
                  <th className="py-2 pr-2">Site</th>
                  <th className="py-2 pr-2">Services</th>
                  <th className="py-2 pr-2">Customers</th>
                  <th className="py-2 pr-2">Users</th>
                  <th className="py-2 pr-2">Recommendation</th>
                  <th className="py-2 pr-2" />
                </tr>
              </thead>
              <tbody>
                {singlePointsOfFailure().map((s) => {
                  const ci = ciById[s.ciId];
                  return (
                    <tr key={s.ciId} className="border-b border-border">
                      <td className="py-1.5 pr-2 font-mono text-blue">{s.ciId}</td>
                      <td className="py-1.5 pr-2">{ci?.ciClass}</td>
                      <td className="py-1.5 pr-2">
                        {ci?.siteId ? siteById[ci.siteId]?.name : "—"}
                      </td>
                      <td className="py-1.5 pr-2">{s.impactedServiceIds.length}</td>
                      <td className="py-1.5 pr-2">{s.impactedCustomerIds.length}</td>
                      <td className="py-1.5 pr-2 tabular-nums">
                        {s.usersAffected.toLocaleString()}
                      </td>
                      <td className="py-1.5 pr-2">{s.recommendation}</td>
                      <td className="py-1.5 pr-2">
                        <button
                          onClick={() => {
                            setTab("failure");
                            setFailedIds(new Set([s.ciId]));
                            setDegradedIds(new Set());
                            setSelectedId(s.ciId);
                          }}
                          className="text-blue hover:underline"
                        >
                          Simulate
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        </TabsContent>

        <TabsContent value="precheck">
          <Card subtitle="Every recommended action, pre-checked against the current topology and schedule">
            <ul className="space-y-2">
              {recommendedActions.map((a) => {
                const pc = preCheck(a.id);
                return (
                  <li key={a.id} className="border border-border rounded-sm p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] text-muted-foreground mr-2">
                          {a.id}
                        </span>
                        <span className="text-xs font-medium">{a.title}</span>
                      </div>
                      <Pill
                        tone={
                          pc.verdict === "Safe"
                            ? "teal"
                            : pc.verdict === "Safe with warning"
                              ? "amber"
                              : "crimson"
                        }
                      >
                        {pc.verdict}
                      </Pill>
                    </div>
                    <ul className="mt-1.5 space-y-1 text-[11px] text-muted-foreground list-disc pl-4">
                      {pc.findings.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                    {a.playbookId && (
                      <a
                        href="/app/playbooks"
                        className="inline-block mt-1.5 text-[11px] text-blue hover:underline"
                      >
                        View playbook {a.playbookId}
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{children}</span>
    </div>
  );
}

function CapacityForecastChart({ ciId }: { ciId: string }) {
  const forecast = capacityForecast(ciId, 5);
  if (!forecast) {
    return <p className="text-xs text-muted-foreground">No capacity data for this CI.</p>;
  }
  const ci = ciById[ciId];
  const basePct = ci?.capacity ? (ci.capacity.baselineUsed / ci.capacity.total) * 100 : 0;
  const months = 24;
  const data = Array.from({ length: months + 1 }, (_, m) => ({
    month: m,
    pct: Math.min(120, basePct * Math.pow(1.05, m)),
  }));
  return (
    <div>
      <div style={{ width: "100%", height: 180 }}>
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
            <XAxis
              dataKey="month"
              tick={{ fontSize: 10 }}
              label={{ value: "months", fontSize: 10, position: "insideBottom", offset: -2 }}
            />
            <YAxis tick={{ fontSize: 10 }} domain={[0, 120]} />
            <Tooltip
              formatter={(v: number) => `${v.toFixed(1)}%`}
              labelFormatter={(m) => `Month ${m}`}
            />
            <ReferenceLine y={70} stroke="var(--amber)" strokeDasharray="3 3" />
            <ReferenceLine y={85} stroke="var(--crimson)" strokeDasharray="3 3" />
            <ReferenceLine y={100} stroke="var(--crimson)" />
            <Line type="monotone" dataKey="pct" stroke="var(--navy)" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <dl className="mt-2 space-y-1 text-xs">
        <Row label="Months to Warning (70%)">
          {Number.isFinite(forecast.warningMonths) ? forecast.warningMonths.toFixed(1) : "—"}
        </Row>
        <Row label="Months to Critical (85%)">
          {Number.isFinite(forecast.criticalMonths) ? forecast.criticalMonths.toFixed(1) : "—"}
        </Row>
        <Row label="Months to Overloaded (100%)">
          {Number.isFinite(forecast.overloadedMonths) ? forecast.overloadedMonths.toFixed(1) : "—"}
        </Row>
      </dl>
    </div>
  );
}

function buildTwinGraph(
  failedIds: Set<string>,
  degradedIds: Set<string>,
): { nodes: TopoNode[]; edges: TopoEdge[] } {
  const relevant = cis.filter(
    (c) => twinClasses.includes(c.ciClass) || c.ciClass === "Business Service",
  );
  const columnOf = (ciClass: CiClass): number => {
    if (ciClass === "Business Service") return 1;
    if (ciClass === "Firewall" || ciClass === "SBC" || ciClass === "Wireless Controller") return 4;
    return 3;
  };
  const nodes: TopoNode[] = relevant
    .map((c) => ({
      id: c.id,
      column: columnOf(c.ciClass),
      label: c.name,
      sublabel: c.ciClass,
      health: failedIds.has(c.id)
        ? ("critical" as const)
        : degradedIds.has(c.id)
          ? ("warn" as const)
          : ("ok" as const),
      redundancyGroup: c.redundancyGroup,
      dashedBorder: c.role === "secondary",
    }))
    .sort((a, b) => a.column - b.column || a.id.localeCompare(b.id));

  const nodeIds = new Set(nodes.map((n) => n.id));
  const edges: TopoEdge[] = [];
  const seen = new Set<string>();
  for (const r of relationships) {
    if (r.type === "hosted_at" || r.type === "serves" || r.type === "protects") continue;
    if (!nodeIds.has(r.sourceId) || !nodeIds.has(r.targetId)) continue;
    const key = `${r.sourceId}>${r.targetId}>${r.type}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({ id: r.id, from: r.sourceId, to: r.targetId, dashed: r.type === "backs_up" });
  }

  return { nodes, edges };
}
