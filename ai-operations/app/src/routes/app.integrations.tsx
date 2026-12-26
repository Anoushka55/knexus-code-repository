import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plug, Zap } from "lucide-react";
import { Card, Pill, Sparkline } from "@/components/aiops/primitives";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  getIntegrations,
  outboundActivityFeed,
  type Integration,
  type IntegrationCategory,
} from "@/lib/aiops";
import { relative, useSession } from "@/lib/aiops/session";

export const Route = createFileRoute("/app/integrations")({
  head: () => ({ meta: [{ title: "Integrations — AI Operations" }] }),
  component: IntegrationsPage,
});

const categories: IntegrationCategory[] = [
  "Observability",
  "Discovery & CMDB",
  "ITSM",
  "Collaboration",
  "On-call",
  "Security",
  "Cloud",
];

function IntegrationsPage() {
  const { shift } = useSession();
  const [category, setCategory] = useState<string>("all");
  const [selected, setSelected] = useState<Integration | null>(null);
  const [localActivity, setLocalActivity] = useState<Record<string, string[]>>({});

  const integrations = getIntegrations(shift);
  const rows = integrations.filter((i) => category === "all" || i.category === category);

  const inbound = integrations.filter((i) => i.direction !== "Outbound");
  const outbound = integrations.filter((i) => i.direction !== "Inbound");

  const act = (id: string, label: string) => {
    setLocalActivity((prev) => ({
      ...prev,
      [id]: [`${label} — simulated, completed just now`, ...(prev[id] ?? [])].slice(0, 3),
    }));
  };

  return (
    <div className="p-5 space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-navy">Integrations Hub</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Connector status, data flow and sync health. All connections are simulated.
        </p>
      </div>

      <Card
        title="Data flow"
        subtitle="Inbound sources → AI Operations platform → outbound targets"
      >
        <FlowDiagram inbound={inbound} outbound={outbound} />
      </Card>

      <Card
        title="Outbound activity"
        subtitle="Tickets, change requests, notifications and CMDB updates"
      >
        <ul className="-m-4 divide-y divide-border max-h-56 overflow-y-auto">
          {outboundActivityFeed(shift).map((a) => (
            <li key={a.id} className="flex items-center gap-3 px-4 py-1.5 text-[11px]">
              <span className="font-mono text-muted-foreground w-14 shrink-0">
                {relative(a.minutesAgo)}
              </span>
              <Pill tone="muted">{a.kind}</Pill>
              <span className="truncate flex-1">{a.text}</span>
            </li>
          ))}
        </ul>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-7 text-xs bg-background border border-border rounded-sm px-2"
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <span className="text-[11px] text-muted-foreground ml-auto">{rows.length} connectors</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {rows.map((i) => (
          <button
            key={i.id}
            onClick={() => setSelected(i)}
            className="text-left bg-surface border border-border rounded-md p-3 hover:border-navy"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold truncate">{i.vendorLabel}</span>
              <StatusPill status={i.status} />
            </div>
            <div className="text-[11px] text-muted-foreground mt-1">
              {i.category} · {i.direction}
            </div>
            <div className="flex items-center justify-between mt-2 text-[11px] text-muted-foreground">
              <span>Last sync {relative(i.lastSyncMinutesAgo)}</span>
              <span className="tabular-nums">{i.recordsLast24h.toLocaleString()}/24h</span>
            </div>
            {i.errorRatePct > 1 && (
              <div className="mt-1 text-[11px] text-amber">{i.errorRatePct}% error rate</div>
            )}
          </button>
        ))}
      </div>

      <Sheet open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <SheetContent className="overflow-y-auto sm:max-w-lg">
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle>{selected.vendorLabel}</SheetTitle>
                <SheetDescription>
                  {selected.category} · {selected.direction} · {selected.authMethod}
                </SheetDescription>
              </SheetHeader>

              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={() => act(selected.id, "Test connection")}
                  className="inline-flex items-center gap-1.5 h-8 px-3 text-xs border border-border rounded-sm hover:border-navy"
                >
                  <Zap className="w-3.5 h-3.5" /> Test connection
                </button>
                <button
                  onClick={() => act(selected.id, "Sync now")}
                  className="inline-flex items-center gap-1.5 h-8 px-3 text-xs border border-border rounded-sm hover:border-navy"
                >
                  <Plug className="w-3.5 h-3.5" /> Sync now
                </button>
                <Pill tone="muted">Simulated</Pill>
              </div>

              <Tabs defaultValue="overview" className="mt-4">
                <TabsList>
                  <TabsTrigger value="overview">Overview</TabsTrigger>
                  <TabsTrigger value="mapping">Field mapping</TabsTrigger>
                  <TabsTrigger value="activity">Activity log</TabsTrigger>
                  <TabsTrigger value="health">Health</TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="space-y-2 text-xs">
                  <Row label="Status">
                    <StatusPill status={selected.status} />
                  </Row>
                  <Row label="Objects">{selected.objects.join(", ")}</Row>
                  <Row label="Records (24h)">{selected.recordsLast24h.toLocaleString()}</Row>
                  <Row label="Error rate">{selected.errorRatePct}%</Row>
                  <Row label="Last sync">{relative(selected.lastSyncMinutesAgo)}</Row>
                </TabsContent>

                <TabsContent value="mapping">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-[10px] uppercase tracking-wide text-muted-foreground border-b border-border">
                        <th className="py-1.5 pr-2">Source</th>
                        <th className="py-1.5 pr-2">Target</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.fieldMappings.map((m) => (
                        <tr key={`${m.source}-${m.target}`} className="border-b border-border">
                          <td className="py-1.5 pr-2 font-mono">{m.source}</td>
                          <td className="py-1.5 pr-2 font-mono text-blue">{m.target}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TabsContent>

                <TabsContent value="activity">
                  <ul className="space-y-1.5 text-xs">
                    {(localActivity[selected.id] ?? []).map((m, i) => (
                      <li key={`local-${i}`} className="text-teal">
                        {m}
                      </li>
                    ))}
                    {selected.recentActivity.map((a, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="font-mono text-muted-foreground w-14 shrink-0">
                          {relative(a.minutesAgo)}
                        </span>
                        <span
                          className={
                            a.level === "error"
                              ? "text-crimson"
                              : a.level === "warn"
                                ? "text-amber"
                                : "text-foreground"
                          }
                        >
                          {a.message}
                        </span>
                      </li>
                    ))}
                  </ul>
                </TabsContent>

                <TabsContent value="health">
                  <div className="text-[11px] text-muted-foreground mb-2">
                    Sync latency trend (illustrative)
                  </div>
                  <Sparkline
                    data={Array.from({ length: 12 }, (_, i) =>
                      selected.status === "Degraded" ? 40 + ((i * 7) % 30) : 10 + ((i * 3) % 8),
                    )}
                    width={260}
                    height={48}
                    color={selected.status === "Degraded" ? "var(--amber)" : "var(--teal)"}
                  />
                </TabsContent>
              </Tabs>
            </>
          )}
        </SheetContent>
      </Sheet>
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

function StatusPill({ status }: { status: string }) {
  const tone =
    status === "Connected"
      ? "success"
      : status === "Degraded"
        ? "amber"
        : status === "Error"
          ? "crimson"
          : "muted";
  return <Pill tone={tone as "success" | "amber" | "crimson" | "muted"}>{status}</Pill>;
}

function FlowDiagram({ inbound, outbound }: { inbound: Integration[]; outbound: Integration[] }) {
  const rowH = 30;
  const height = Math.max(inbound.length, outbound.length) * rowH + 30;
  const leftX = 4;
  const leftW = 200;
  const midX = 320;
  const midW = 160;
  const rightX = 620;
  const rightW = 200;

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 840 ${height}`} className="w-full min-w-[760px]" style={{ height }}>
        <style>{`
          .flow-dash { stroke-dasharray: 4 4; animation: flowmove 1.2s linear infinite; }
          @keyframes flowmove { to { stroke-dashoffset: -8; } }
        `}</style>

        {inbound.map((i, idx) => {
          const y = 14 + idx * rowH;
          const midY = height / 2;
          return (
            <g key={`in-${i.id}`}>
              <rect
                x={leftX}
                y={y}
                width={leftW}
                height={rowH - 6}
                rx={2}
                fill="var(--surface)"
                stroke="var(--border)"
              />
              <text x={leftX + 8} y={y + 15} style={{ fontSize: 9.5 }} className="fill-foreground">
                {i.vendorLabel}
              </text>
              <path
                d={`M${leftX + leftW},${y + (rowH - 6) / 2} C${(leftX + leftW + midX) / 2},${y + (rowH - 6) / 2} ${(leftX + leftW + midX) / 2},${midY} ${midX},${midY}`}
                fill="none"
                stroke="var(--teal)"
                strokeWidth={1}
                className="flow-dash"
                opacity={0.6}
              />
            </g>
          );
        })}

        <rect x={midX} y={height / 2 - 24} width={midW} height={48} rx={4} fill="var(--navy)" />
        <text
          x={midX + midW / 2}
          y={height / 2 - 2}
          textAnchor="middle"
          style={{ fontSize: 10, fontWeight: 700 }}
          fill="#fff"
        >
          AI Operations
        </text>
        <text
          x={midX + midW / 2}
          y={height / 2 + 13}
          textAnchor="middle"
          style={{ fontSize: 8.5 }}
          fill="rgba(255,255,255,0.75)"
        >
          platform
        </text>

        {outbound.map((i, idx) => {
          const y = 14 + idx * rowH;
          const midY = height / 2;
          return (
            <g key={`out-${i.id}`}>
              <path
                d={`M${midX + midW},${midY} C${(midX + midW + rightX) / 2},${midY} ${(midX + midW + rightX) / 2},${y + (rowH - 6) / 2} ${rightX},${y + (rowH - 6) / 2}`}
                fill="none"
                stroke="var(--blue)"
                strokeWidth={1}
                className="flow-dash"
                opacity={0.6}
              />
              <rect
                x={rightX}
                y={y}
                width={rightW}
                height={rowH - 6}
                rx={2}
                fill="var(--surface)"
                stroke="var(--border)"
              />
              <text x={rightX + 8} y={y + 15} style={{ fontSize: 9.5 }} className="fill-foreground">
                {i.vendorLabel}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
