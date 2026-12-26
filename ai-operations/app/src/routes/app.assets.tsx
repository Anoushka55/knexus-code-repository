import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Card, Pill } from "@/components/aiops/primitives";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  assets,
  assetRecommendation,
  assetRisk,
  ciById,
  daysToEndOfSupport,
  licenceUtilisation,
  sites,
  siteById,
  warrantyStatus,
  ANCHOR_ISO,
  type AssetRecord,
} from "@/lib/aiops";

export const Route = createFileRoute("/app/assets")({
  head: () => ({ meta: [{ title: "Asset Inventory — AI Operations" }] }),
  component: AssetsPage,
});

function AssetsPage() {
  const [selected, setSelected] = useState<AssetRecord | null>(null);

  const inWarrantyPct = Math.round(
    (assets.filter((a) => warrantyStatus(a.ciId) === "In warranty").length / assets.length) * 100,
  );
  const pastEndOfSupport = assets.filter((a) => (daysToEndOfSupport(a.ciId) ?? 1) < 0).length;
  const eosWithin180 = assets.filter((a) => {
    const d = daysToEndOfSupport(a.ciId);
    return d !== undefined && d >= 0 && d < 180;
  }).length;
  const annualSupportCost = assets.reduce((sum, a) => sum + a.annualSupportCost, 0);
  const licUtil = licenceUtilisation();
  const avgLicUtil = Math.round(
    licUtil.reduce((sum, l) => sum + l.utilisationPct, 0) / licUtil.length,
  );

  return (
    <div className="p-5 space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-navy">Asset Inventory</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          Lifecycle, warranty, support and licensing for every physical and licensed CI. Anchored to{" "}
          {ANCHOR_ISO}.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <Kpi label="Total assets" value={assets.length} />
        <Kpi label="In warranty" value={`${inWarrantyPct}%`} />
        <Kpi
          label="Past end of support"
          value={pastEndOfSupport}
          tone={pastEndOfSupport > 0 ? "crimson" : "default"}
        />
        <Kpi
          label="EoS within 180d"
          value={eosWithin180}
          tone={eosWithin180 > 0 ? "amber" : "default"}
        />
        <Kpi label="Annual support cost" value={`₹${(annualSupportCost / 100000).toFixed(1)}L`} />
        <Kpi
          label="Licence utilisation"
          value={`${avgLicUtil}%`}
          tone={avgLicUtil > 95 ? "amber" : "default"}
        />
      </div>

      <Tabs defaultValue="hardware">
        <TabsList>
          <TabsTrigger value="hardware">Hardware</TabsTrigger>
          <TabsTrigger value="licences">Licences</TabsTrigger>
          <TabsTrigger value="lifecycle">Lifecycle</TabsTrigger>
          <TabsTrigger value="risk">Risk</TabsTrigger>
        </TabsList>

        <TabsContent value="hardware">
          <HardwareTab onSelect={setSelected} />
        </TabsContent>
        <TabsContent value="licences">
          <LicencesTab />
        </TabsContent>
        <TabsContent value="lifecycle">
          <LifecycleTab />
        </TabsContent>
        <TabsContent value="risk">
          <RiskTab />
        </TabsContent>
      </Tabs>

      <Sheet open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <SheetContent className="overflow-y-auto">
          {selected && <AssetDetail asset={selected} />}
        </SheetContent>
      </Sheet>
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

function HardwareTab({ onSelect }: { onSelect: (a: AssetRecord) => void }) {
  const [site, setSite] = useState("all");
  const [cls, setCls] = useState("all");
  const [lifecycle, setLifecycle] = useState("all");
  const [warranty, setWarranty] = useState("all");
  const [query, setQuery] = useState("");

  const classes = useMemo(
    () => [...new Set(assets.map((a) => ciById[a.ciId]?.ciClass).filter(Boolean))].sort(),
    [],
  );

  const rows = assets.filter((a) => {
    const ci = ciById[a.ciId];
    if (site !== "all" && ci?.siteId !== site) return false;
    if (cls !== "all" && ci?.ciClass !== cls) return false;
    if (lifecycle !== "all" && a.lifecycleState !== lifecycle) return false;
    if (warranty !== "all" && warrantyStatus(a.ciId) !== warranty) return false;
    if (query && !`${a.ciId} ${a.assetTag} ${a.model}`.toLowerCase().includes(query.toLowerCase()))
      return false;
    return true;
  });

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2 mb-3">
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
        <select
          value={cls}
          onChange={(e) => setCls(e.target.value)}
          className="h-7 text-xs bg-background border border-border rounded-sm px-2"
        >
          <option value="all">All classes</option>
          {classes.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={lifecycle}
          onChange={(e) => setLifecycle(e.target.value)}
          className="h-7 text-xs bg-background border border-border rounded-sm px-2"
        >
          <option value="all">All lifecycle states</option>
          {["In Use", "In Stock", "In Repair", "Pending Retirement", "Retired"].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={warranty}
          onChange={(e) => setWarranty(e.target.value)}
          className="h-7 text-xs bg-background border border-border rounded-sm px-2"
        >
          <option value="all">Any warranty</option>
          <option value="In warranty">In warranty</option>
          <option value="Out of warranty">Out of warranty</option>
        </select>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search"
          className="h-7 text-xs bg-background border border-border rounded-sm px-2 w-40"
        />
        <span className="text-[11px] text-muted-foreground ml-auto">{rows.length} assets</span>
      </div>

      <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-surface">
            <tr className="text-left text-[10px] uppercase tracking-wide text-muted-foreground border-b border-border">
              <th className="py-2 pr-2">Asset tag</th>
              <th className="py-2 pr-2">CI</th>
              <th className="py-2 pr-2">Class</th>
              <th className="py-2 pr-2">Site</th>
              <th className="py-2 pr-2">Model</th>
              <th className="py-2 pr-2">Firmware</th>
              <th className="py-2 pr-2">Warranty end</th>
              <th className="py-2 pr-2">End of support</th>
              <th className="py-2 pr-2">State</th>
              <th className="py-2 pr-2">Owner</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => {
              const ci = ciById[a.ciId];
              const days = daysToEndOfSupport(a.ciId);
              return (
                <tr
                  key={a.ciId}
                  onClick={() => onSelect(a)}
                  className="border-b border-border hover:bg-background cursor-pointer"
                >
                  <td className="py-1.5 pr-2 font-mono">{a.assetTag}</td>
                  <td className="py-1.5 pr-2 font-mono text-blue">{a.ciId}</td>
                  <td className="py-1.5 pr-2">{ci?.ciClass}</td>
                  <td className="py-1.5 pr-2">{ci?.siteId ? siteById[ci.siteId]?.name : "—"}</td>
                  <td className="py-1.5 pr-2">{a.model}</td>
                  <td className="py-1.5 pr-2 font-mono">{a.firmwareVersion}</td>
                  <td className="py-1.5 pr-2 tabular-nums">{a.warrantyEnd}</td>
                  <td
                    className={`py-1.5 pr-2 tabular-nums ${days !== undefined && days < 0 ? "text-crimson" : ""}`}
                  >
                    {a.endOfSupport}
                  </td>
                  <td className="py-1.5 pr-2">{a.lifecycleState}</td>
                  <td className="py-1.5 pr-2">{a.owner}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function LicencesTab() {
  const rows = licenceUtilisation();
  return (
    <Card>
      <ul className="space-y-3">
        {rows.map((l) => (
          <li key={l.id} className="border border-border rounded-sm p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold">{l.product}</div>
                <div className="text-[11px] text-muted-foreground">
                  {l.type} · renews {l.renewalDate} · ₹{(l.annualCost / 100000).toFixed(1)}L/yr
                </div>
              </div>
              {l.overEntitled && <Pill tone="crimson">Over entitlement</Pill>}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="flex-1 h-2 bg-background rounded-sm border border-border overflow-hidden">
                <div
                  className={`h-full ${l.overEntitled ? "bg-crimson" : "bg-teal"}`}
                  style={{ width: `${Math.min(100, l.utilisationPct)}%` }}
                />
              </div>
              <span className="text-[11px] tabular-nums w-28 text-right">
                {l.consumed} / {l.entitled} ({l.utilisationPct}%)
              </span>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function LifecycleTab() {
  const months = 24;
  const bySite = useMemo(() => {
    const map = new Map<string, { ciId: string; months: number }[]>();
    for (const a of assets) {
      const ci = ciById[a.ciId];
      const siteId = ci?.siteId ?? "Unassigned";
      const days = daysToEndOfSupport(a.ciId);
      if (days === undefined) continue;
      const m = days / 30;
      if (m > months) continue;
      if (!map.has(siteId)) map.set(siteId, []);
      map.get(siteId)!.push({ ciId: a.ciId, months: m });
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, []);

  const rowH = 28;
  const width = 900;
  const leftPad = 110;
  const chartW = width - leftPad - 20;
  const height = bySite.length * rowH + 40;
  const x = (m: number) =>
    leftPad + ((Math.max(-6, Math.min(months, m)) + 6) / (months + 6)) * chartW;
  const todayX = x(0);

  return (
    <Card subtitle="End-of-support dates over the next 24 months, grouped by site">
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[720px]" style={{ height }}>
          <line
            x1={todayX}
            x2={todayX}
            y1={10}
            y2={height - 10}
            stroke="var(--navy)"
            strokeWidth={1.5}
          />
          <text x={todayX + 4} y={14} style={{ fontSize: 9 }} className="fill-navy">
            Today ({ANCHOR_ISO})
          </text>
          {bySite.map(([siteId, items], i) => {
            const y = 26 + i * rowH;
            return (
              <g key={siteId}>
                <text x={0} y={y + 4} style={{ fontSize: 9.5 }} className="fill-foreground">
                  {siteId === "Unassigned" ? siteId : siteById[siteId]?.name}
                </text>
                <line
                  x1={leftPad}
                  x2={width - 10}
                  y1={y}
                  y2={y}
                  stroke="var(--border)"
                  strokeWidth={1}
                />
                {items.map((item) => (
                  <circle
                    key={item.ciId}
                    cx={x(item.months)}
                    cy={y}
                    r={4}
                    fill={
                      item.months < 0
                        ? "var(--crimson)"
                        : item.months < 6
                          ? "var(--amber)"
                          : "var(--teal)"
                    }
                  >
                    <title>{item.ciId}</title>
                  </circle>
                ))}
              </g>
            );
          })}
        </svg>
      </div>
    </Card>
  );
}

function RiskTab() {
  const ranked = useMemo(
    () =>
      assets
        .map((a) => ({ asset: a, risk: assetRisk(a.ciId) }))
        .sort((a, b) => b.risk.score - a.risk.score)
        .slice(0, 25),
    [],
  );

  return (
    <Card subtitle="Assets ranked by composite risk score">
      <ul className="space-y-2">
        {ranked.map(({ asset, risk }) => (
          <li key={asset.ciId} className="border border-border rounded-sm p-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-blue">{asset.ciId}</span>
                  <span className="text-xs font-medium truncate">{ciById[asset.ciId]?.name}</span>
                </div>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {risk.drivers.slice(0, 3).map((d) => (
                    <Pill key={d.label} tone="muted">
                      {d.label}
                    </Pill>
                  ))}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div
                  className={`text-base font-semibold tabular-nums ${
                    risk.score >= 60
                      ? "text-crimson"
                      : risk.score >= 35
                        ? "text-amber"
                        : "text-teal"
                  }`}
                >
                  {risk.score}
                </div>
                <div className="text-[10px] text-muted-foreground">
                  {assetRecommendation(asset.ciId)}
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function AssetDetail({ asset }: { asset: AssetRecord }) {
  const ci = ciById[asset.ciId];
  return (
    <>
      <SheetHeader>
        <SheetTitle>{asset.assetTag}</SheetTitle>
        <SheetDescription>{ci?.name ?? asset.ciId}</SheetDescription>
      </SheetHeader>
      <div className="mt-4 space-y-3 text-xs">
        <DetailRow label="CI">{asset.ciId}</DetailRow>
        <DetailRow label="Class">{ci?.ciClass}</DetailRow>
        <DetailRow label="Site">{ci?.siteId ? siteById[ci.siteId]?.name : "—"}</DetailRow>
        <DetailRow label="Model">{asset.model}</DetailRow>
        <DetailRow label="Manufacturer class">{asset.manufacturerClass}</DetailRow>
        <DetailRow label="Serial number">{asset.serialNumber}</DetailRow>
        <DetailRow label="Firmware">{asset.firmwareVersion}</DetailRow>
        <DetailRow label="Purchase date">{asset.purchaseDate}</DetailRow>
        <DetailRow label="Warranty end">
          {asset.warrantyEnd} ({warrantyStatus(asset.ciId)})
        </DetailRow>
        <DetailRow label="Support">
          {asset.supportLevel} · {asset.supportContractId}
        </DetailRow>
        <DetailRow label="End of sale / support">
          {asset.endOfSale} / {asset.endOfSupport}
        </DetailRow>
        <DetailRow label="Lifecycle state">{asset.lifecycleState}</DetailRow>
        <DetailRow label="Owner / cost centre">
          {asset.owner} · {asset.costCentre}
        </DetailRow>
        <DetailRow label="Purchase / annual support cost">
          ₹{asset.purchaseCost.toLocaleString("en-IN")} / ₹
          {asset.annualSupportCost.toLocaleString("en-IN")}
        </DetailRow>
        {asset.knownIssues && asset.knownIssues.length > 0 && (
          <div className="pt-2 border-t border-border">
            <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
              Known issues
            </div>
            {asset.knownIssues.map((k) => (
              <div key={k.id} className="text-xs">
                {k.summary} (firmware {k.firmware}, fixed in {k.fixedIn})
              </div>
            ))}
          </div>
        )}
        <div className="pt-2 border-t border-border">
          <a
            href={`/app/service-map?focus=${asset.ciId}`}
            className="inline-flex items-center h-8 px-3 text-xs border border-border rounded-sm hover:border-navy"
          >
            View on Service Map
          </a>
        </div>
      </div>
    </>
  );
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className="text-right font-medium min-w-0">{children}</span>
    </div>
  );
}
