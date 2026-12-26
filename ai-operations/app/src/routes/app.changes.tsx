import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Card, Pill } from "@/components/aiops/primitives";
import { changesInWindow, ciById, sites, type ChangeState } from "@/lib/aiops";
import { forward, relative, useSession } from "@/lib/aiops/session";

export const Route = createFileRoute("/app/changes")({
  head: () => ({ meta: [{ title: "Changes — AI Operations" }] }),
  component: ChangesPage,
});

const states: ChangeState[] = [
  "Scheduled",
  "Implementing",
  "Implemented",
  "Failed",
  "Rolled back",
  "Cancelled",
];

function ChangesPage() {
  const { shift } = useSession();
  const [state, setState] = useState("all");
  const [risk, setRisk] = useState("all");
  const [site, setSite] = useState("all");
  const [linkedOnly, setLinkedOnly] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const rows = useMemo(() => {
    return changesInWindow(shift)
      .filter((c) => state === "all" || c.state === state)
      .filter((c) => risk === "all" || c.risk === risk)
      .filter((c) => site === "all" || c.siteId === site)
      .filter((c) => !linkedOnly || c.linkedProblemId);
  }, [shift, state, risk, site, linkedOnly]);

  const selectedChange = rows.find((c) => c.id === selected) ?? null;

  return (
    <div className="p-5 space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-navy">Changes</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          The last 7 days and next 24 hours of change activity across the estate.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={state}
          onChange={(e) => setState(e.target.value)}
          className="h-7 text-xs bg-background border border-border rounded-sm px-2"
        >
          <option value="all">All states</option>
          {states.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={risk}
          onChange={(e) => setRisk(e.target.value)}
          className="h-7 text-xs bg-background border border-border rounded-sm px-2"
        >
          <option value="all">All risk</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
        <select
          value={site}
          onChange={(e) => setSite(e.target.value)}
          className="h-7 text-xs bg-background border border-border rounded-sm px-2"
        >
          <option value="all">All sites</option>
          {sites.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={linkedOnly}
            onChange={(e) => setLinkedOnly(e.target.checked)}
          />
          Linked to incidents only
        </label>
        <span className="text-[11px] text-muted-foreground ml-auto">{rows.length} changes</span>
      </div>

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 lg:col-span-8">
          <Card>
            <ul className="-m-4 divide-y divide-border">
              {rows.map((c) => (
                <li
                  key={c.id}
                  onClick={() => setSelected(c.id)}
                  className={`px-4 py-3 cursor-pointer hover:bg-background ${
                    selected === c.id ? "bg-background" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] text-muted-foreground">{c.id}</span>
                      <span className="text-xs font-medium truncate">{c.title}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <RiskPill risk={c.risk} />
                      <StateBadge state={c.state} />
                    </div>
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-1">
                    {c.type} ·{" "}
                    {c.effectiveMinutesAgo >= 0
                      ? `implemented ${relative(c.effectiveMinutesAgo)}`
                      : `scheduled ${forward(-c.effectiveMinutesAgo)}`}{" "}
                    · {c.ciIds.join(", ")}
                    {c.linkedProblemId && (
                      <>
                        {" "}
                        · <Pill tone="crimson">{c.linkedProblemId}</Pill>
                      </>
                    )}
                  </div>
                </li>
              ))}
              {rows.length === 0 && (
                <li className="px-4 py-6 text-center text-xs text-muted-foreground">
                  No changes match the current filters.
                </li>
              )}
            </ul>
          </Card>
        </div>

        <div className="col-span-12 lg:col-span-4">
          <Card title={selectedChange ? selectedChange.id : "Select a change"}>
            {!selectedChange && (
              <p className="text-xs text-muted-foreground">
                Click a change to see its CIs and summary.
              </p>
            )}
            {selectedChange && (
              <div className="space-y-2 text-xs">
                <div className="font-medium">{selectedChange.title}</div>
                <p className="text-muted-foreground leading-relaxed">{selectedChange.summary}</p>
                <div className="pt-2 border-t border-border space-y-1">
                  <Row label="Type">{selectedChange.type}</Row>
                  <Row label="State">{selectedChange.state}</Row>
                  <Row label="Risk">{selectedChange.risk}</Row>
                  <Row label="Requested by">{selectedChange.requestedBy}</Row>
                  {selectedChange.approvedBy && (
                    <Row label="Approved by">{selectedChange.approvedBy}</Row>
                  )}
                </div>
                <div className="pt-2 border-t border-border">
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
                    CIs
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedChange.ciIds.map((id) => (
                      <a
                        key={id}
                        href={`/app/service-map?focus=${id}`}
                        className="text-[11px] font-mono text-blue hover:underline"
                      >
                        {ciById[id]?.name ?? id}
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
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

function RiskPill({ risk }: { risk: string }) {
  const tone = risk === "High" ? "crimson" : risk === "Medium" ? "amber" : "muted";
  return <Pill tone={tone as "crimson" | "amber" | "muted"}>{risk}</Pill>;
}

function StateBadge({ state }: { state: string }) {
  const tone =
    state === "Implemented"
      ? "success"
      : state === "Failed" || state === "Rolled back"
        ? "crimson"
        : state === "Scheduled" || state === "Implementing"
          ? "blue"
          : "muted";
  return <Pill tone={tone as "success" | "crimson" | "blue" | "muted"}>{state}</Pill>;
}
