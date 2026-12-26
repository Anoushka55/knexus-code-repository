import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Radar, RefreshCw } from "lucide-react";
import { Card, Pill } from "@/components/aiops/primitives";
import { ProblemDrawer } from "@/components/aiops/problem-drawer";
import {
  attributeDriftCount,
  buildRuns,
  ciById,
  coveragePct,
  discoveredCount24h,
  discoverySources,
  getProblem,
  reconciliation,
  reconciliationKinds,
  siteById,
  sourceById,
  staleCount,
  unmanagedCount,
  type Problem,
  type ReconciliationKind,
} from "@/lib/aiops";
import { relative, useSession } from "@/lib/aiops/session";

export const Route = createFileRoute("/app/discovery")({
  head: () => ({ meta: [{ title: "Discovery — AI Operations" }] }),
  component: DiscoveryPage,
});

function DiscoveryPage() {
  const { shift } = useSession();
  const [activeKind, setActiveKind] = useState<ReconciliationKind>("Discovered, not in CMDB");
  const [selectedProblem, setSelectedProblem] = useState<Problem | null>(null);
  const [manualRun, setManualRun] = useState<"idle" | "running" | "done">("idle");

  const runs = buildRuns(shift)
    .slice()
    .sort((a, b) => a.startedMinutesAgo - b.startedMinutesAgo);

  const runDiscoveryNow = () => {
    setManualRun("running");
    window.setTimeout(() => setManualRun("done"), 1800);
  };

  return (
    <div className="p-5 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-navy">Discovery</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            How the estate is found and kept current, and reconciliation against the CMDB.
          </p>
        </div>
        <button
          onClick={runDiscoveryNow}
          disabled={manualRun === "running"}
          className="inline-flex items-center gap-1.5 h-8 px-3 text-xs bg-navy text-white rounded-sm hover:bg-blue disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${manualRun === "running" ? "animate-spin" : ""}`} />
          {manualRun === "running" ? "Running discovery…" : "Run discovery now"}
          <Pill tone="muted">Simulated</Pill>
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Kpi label="CMDB coverage" value={`${coveragePct()}%`} />
        <Kpi label="Discovered (24h)" value={discoveredCount24h()} />
        <Kpi
          label="Unmanaged devices"
          value={unmanagedCount()}
          tone={unmanagedCount() > 0 ? "crimson" : "default"}
        />
        <Kpi label="Stale CIs" value={staleCount()} tone={staleCount() > 0 ? "amber" : "default"} />
        <Kpi
          label="Attribute drift"
          value={attributeDriftCount()}
          tone={attributeDriftCount() > 0 ? "amber" : "default"}
        />
      </div>

      <Card title="Sources" subtitle={`${discoverySources.length} configured`}>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {discoverySources.map((s) => {
            const latest = runs.find((r) => r.sourceId === s.id);
            return (
              <div key={s.id} className="border border-border rounded-sm p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">{s.name}</span>
                  {latest && <RunStatusPill status={latest.status} />}
                </div>
                <div className="text-[11px] text-muted-foreground mt-1">{s.method}</div>
                <div className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
                  {s.scope}
                </div>
                <div className="text-[10px] text-muted-foreground mt-1.5">
                  Schedule: {s.schedule} · {latest?.found ?? 0} CIs
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="Run history" subtitle="Newest first">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-wide text-muted-foreground border-b border-border">
                <th className="py-2 pr-2">Run</th>
                <th className="py-2 pr-2">Source</th>
                <th className="py-2 pr-2">Started</th>
                <th className="py-2 pr-2">Status</th>
                <th className="py-2 pr-2">Found</th>
                <th className="py-2 pr-2">Created</th>
                <th className="py-2 pr-2">Updated</th>
                <th className="py-2 pr-2">Unchanged</th>
                <th className="py-2 pr-2">Retired</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r.id} className="border-b border-border">
                  <td className="py-1.5 pr-2 font-mono">{r.id}</td>
                  <td className="py-1.5 pr-2">{sourceById[r.sourceId]?.name}</td>
                  <td className="py-1.5 pr-2 text-muted-foreground">
                    {relative(r.startedMinutesAgo)}
                  </td>
                  <td className="py-1.5 pr-2">
                    <div className="flex items-center gap-2">
                      <RunStatusPill status={r.status} />
                      {r.status === "Running" && (
                        <div className="w-20 h-1.5 bg-background rounded-sm border border-border overflow-hidden">
                          <div
                            className="h-full bg-teal"
                            style={{
                              width: `${Math.min(100, Math.round(((r.durationMinutes - r.startedMinutesAgo) / r.durationMinutes) * 100))}%`,
                              transition: "width 0.5s ease",
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="py-1.5 pr-2 tabular-nums">{r.found}</td>
                  <td className="py-1.5 pr-2 tabular-nums">{r.created}</td>
                  <td className="py-1.5 pr-2 tabular-nums">{r.updated}</td>
                  <td className="py-1.5 pr-2 tabular-nums">{r.unchanged}</td>
                  <td className="py-1.5 pr-2 tabular-nums">{r.retired}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Reconciliation">
        <div className="inline-flex items-center bg-background border border-border rounded-sm p-0.5 mb-3">
          {reconciliationKinds.map((k) => (
            <button
              key={k}
              onClick={() => setActiveKind(k)}
              className={`px-2.5 h-7 text-[11px] rounded-sm whitespace-nowrap transition-colors ${
                activeKind === k
                  ? "bg-navy text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {k} ({reconciliation.filter((r) => r.kind === k).length})
            </button>
          ))}
        </div>

        <ul className="space-y-2">
          {reconciliation
            .filter((r) => r.kind === activeKind)
            .map((r) => (
              <li key={r.id} className="border border-border rounded-sm p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-blue">{r.discoveredId}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {siteById[r.siteId]?.name ?? r.siteId}
                    </span>
                  </div>
                  <RiskPill risk={r.risk} />
                </div>
                <p className="text-xs mt-1.5 leading-relaxed">{r.detail}</p>
                <div className="flex items-center justify-between gap-3 mt-2 pt-2 border-t border-border">
                  <span className="text-[11px] text-muted-foreground">{r.suggestedAction}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    {r.linkedProblemId && (
                      <>
                        <button
                          onClick={() => {
                            const p = getProblem(r.linkedProblemId!, shift);
                            if (p) setSelectedProblem(p);
                          }}
                          className="text-[11px] text-blue hover:underline"
                        >
                          {r.linkedProblemId}
                        </button>
                        <a
                          href={`/app/service-map?focus=${r.ciId ?? r.linkedProblemId}`}
                          className="text-[11px] text-blue hover:underline"
                        >
                          Service Map
                        </a>
                      </>
                    )}
                  </div>
                </div>
              </li>
            ))}
          {reconciliation.filter((r) => r.kind === activeKind).length === 0 && (
            <li className="text-xs text-muted-foreground p-3">No items in this category.</li>
          )}
        </ul>
      </Card>

      {selectedProblem && (
        <ProblemDrawer problem={selectedProblem} onClose={() => setSelectedProblem(null)} />
      )}

      <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
        <Radar className="w-3 h-3" /> Discovery coverage is computed from CMDB CIs discovered within
        the last 24 hours ({ciById["WAN-EDGE-MUM-07"]?.discoverySource ? "live" : "static"} model).
      </p>
    </div>
  );
}

function Kpi({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string | number;
  tone?: "default" | "crimson" | "amber";
}) {
  return (
    <div className="bg-surface border border-border rounded-md p-3">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div
        className={`text-lg font-semibold tabular-nums mt-0.5 ${
          tone === "crimson" ? "text-crimson" : tone === "amber" ? "text-amber" : "text-navy"
        }`}
      >
        {value}
      </div>
    </div>
  );
}

function RunStatusPill({ status }: { status: string }) {
  const tone =
    status === "Completed"
      ? "success"
      : status === "Running"
        ? "teal"
        : status === "Partial"
          ? "amber"
          : "crimson";
  return <Pill tone={tone as "success" | "teal" | "amber" | "crimson"}>{status}</Pill>;
}

function RiskPill({ risk }: { risk: string }) {
  const tone = risk === "High" ? "crimson" : risk === "Medium" ? "amber" : "muted";
  return <Pill tone={tone as "crimson" | "amber" | "muted"}>{risk}</Pill>;
}
