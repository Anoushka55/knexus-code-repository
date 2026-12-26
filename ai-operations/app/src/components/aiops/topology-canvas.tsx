import { useMemo, useRef, useState } from "react";

/**
 * Shared hand-rolled SVG topology renderer used by the Service Map and the
 * Digital Twin. Layout is deterministic: columns are fixed by the caller,
 * rows within a column are pre-sorted by the caller (criticality, then id),
 * so positions never shift between renders of the same node set.
 */

export type NodeHealth = "ok" | "warn" | "critical" | "standby" | "unmanaged";

export interface TopoNode {
  id: string;
  column: number;
  label: string;
  sublabel?: string;
  health: NodeHealth;
  /** Faint dashed outline grouping redundant members together. */
  redundancyGroup?: string;
  /** Dashed border, e.g. a secondary path or an unmanaged CI. */
  dashedBorder?: boolean;
  badge?: string;
}

export interface TopoEdge {
  id: string;
  from: string;
  to: string;
  dashed?: boolean;
}

const COL_W = 172;
const COL_GAP = 46;
const ROW_H = 38;
const ROW_GAP = 10;
const PAD = 24;

const healthColor: Record<NodeHealth, string> = {
  ok: "var(--teal)",
  warn: "var(--amber)",
  critical: "var(--crimson)",
  standby: "var(--muted-foreground)",
  unmanaged: "var(--crimson)",
};

export function TopologyCanvas({
  columns,
  nodes,
  edges,
  selectedId,
  upstreamIds,
  downstreamIds,
  onSelect,
  onBadgeClick,
  height = 560,
}: {
  columns: string[];
  nodes: TopoNode[];
  edges: TopoEdge[];
  selectedId?: string;
  /** Highlighted in crimson (impacted by the selection). */
  upstreamIds?: Set<string>;
  /** Highlighted in navy (depended on by the selection). */
  downstreamIds?: Set<string>;
  onSelect?: (id: string) => void;
  onBadgeClick?: (id: string) => void;
  height?: number;
}) {
  const positioned = useMemo(() => {
    const byColumn = new Map<number, TopoNode[]>();
    for (const n of nodes) {
      if (!byColumn.has(n.column)) byColumn.set(n.column, []);
      byColumn.get(n.column)!.push(n);
    }
    const pos = new Map<string, { x: number; y: number }>();
    for (const [col, list] of byColumn) {
      list.forEach((n, i) => {
        pos.set(n.id, { x: PAD + col * (COL_W + COL_GAP), y: PAD + i * (ROW_H + ROW_GAP) });
      });
    }
    return pos;
  }, [nodes]);

  const contentWidth = PAD * 2 + columns.length * COL_W + (columns.length - 1) * COL_GAP;
  const maxRows = Math.max(1, ...columns.map((_, i) => nodes.filter((n) => n.column === i).length));
  const contentHeight = PAD * 2 + maxRows * (ROW_H + ROW_GAP);

  const [view, setView] = useState({ x: 0, y: 0, w: contentWidth, h: contentHeight });
  const dragRef = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const fit = () => setView({ x: 0, y: 0, w: contentWidth, h: contentHeight });

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 1.1 : 0.9;
    setView((v) => {
      const w = Math.max(200, Math.min(contentWidth * 2.5, v.w * factor));
      const h = w * (v.h / v.w);
      // Zoom around the cursor position.
      const rect = svgRef.current?.getBoundingClientRect();
      const px = rect ? (e.clientX - rect.left) / rect.width : 0.5;
      const py = rect ? (e.clientY - rect.top) / rect.height : 0.5;
      const x = v.x + (v.w - w) * px;
      const y = v.y + (v.h - h) * py;
      return { x, y, w, h };
    });
  };

  const onMouseDown = (e: React.MouseEvent) => {
    dragRef.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
  };
  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragRef.current) return;
    const rect = svgRef.current?.getBoundingClientRect();
    const scale = rect ? view.w / rect.width : 1;
    const dx = (e.clientX - dragRef.current.x) * scale;
    const dy = (e.clientY - dragRef.current.y) * scale;
    setView((v) => ({ ...v, x: dragRef.current!.vx - dx, y: dragRef.current!.vy - dy }));
  };
  const endDrag = () => {
    dragRef.current = null;
  };

  const faded = Boolean(selectedId);
  const isDimmed = (id: string) =>
    faded && id !== selectedId && !upstreamIds?.has(id) && !downstreamIds?.has(id);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={fit}
        className="absolute top-1 right-1 z-10 h-6 px-2 text-[10px] rounded-sm border border-border bg-surface hover:border-navy"
      >
        Fit
      </button>
      <svg
        ref={svgRef}
        viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
        style={{ height, cursor: dragRef.current ? "grabbing" : "grab" }}
        className="w-full block border border-border rounded-sm bg-background touch-none"
        onWheel={onWheel}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={endDrag}
        onMouseLeave={endDrag}
        role="img"
        aria-label="Topology map"
      >
        {/* Column headers */}
        {columns.map((label, i) => (
          <text
            key={label}
            x={PAD + i * (COL_W + COL_GAP)}
            y={14}
            style={{ fontSize: 9, textTransform: "uppercase", letterSpacing: 0.4 }}
            className="fill-muted-foreground"
          >
            {label}
          </text>
        ))}

        {/* Redundancy group outlines */}
        {[...new Set(nodes.map((n) => n.redundancyGroup).filter(Boolean))].map((group) => {
          const members = nodes.filter((n) => n.redundancyGroup === group);
          if (members.length < 2) return null;
          const pts = members.map((m) => pos(positioned, m.id));
          const minX = Math.min(...pts.map((p) => p.x)) - 6;
          const minY = Math.min(...pts.map((p) => p.y)) - 6;
          const maxX = Math.max(...pts.map((p) => p.x)) + COL_W + 6;
          const maxY = Math.max(...pts.map((p) => p.y)) + ROW_H + 6;
          return (
            <rect
              key={group}
              x={minX}
              y={minY}
              width={maxX - minX}
              height={maxY - minY}
              rx={6}
              fill="none"
              stroke="var(--border)"
              strokeDasharray="3 3"
              opacity={0.7}
            />
          );
        })}

        {/* Edges */}
        {edges.map((e) => {
          const from = pos(positioned, e.from);
          const to = pos(positioned, e.to);
          const fromColIdx = nodes.find((n) => n.id === e.from)?.column ?? 0;
          const toColIdx = nodes.find((n) => n.id === e.to)?.column ?? 0;
          const leftToRight = toColIdx >= fromColIdx;
          const x1 = leftToRight ? from.x + COL_W : from.x;
          const x2 = leftToRight ? to.x : to.x + COL_W;
          const y1 = from.y + ROW_H / 2;
          const y2 = to.y + ROW_H / 2;
          const mid = (x1 + x2) / 2;
          const highlighted =
            selectedId &&
            (e.from === selectedId ||
              e.to === selectedId ||
              (upstreamIds?.has(e.from) && upstreamIds?.has(e.to)));
          const dimmed = faded && !highlighted;
          return (
            <path
              key={e.id}
              d={`M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`}
              fill="none"
              stroke={highlighted ? "var(--crimson)" : "var(--border)"}
              strokeWidth={highlighted ? 1.6 : 1}
              strokeDasharray={e.dashed ? "4 3" : undefined}
              opacity={dimmed ? 0.15 : highlighted ? 0.9 : 0.6}
            />
          );
        })}

        {/* Nodes */}
        {nodes.map((n) => {
          const p = pos(positioned, n.id);
          const isSelected = n.id === selectedId;
          const isUp = upstreamIds?.has(n.id);
          const isDown = downstreamIds?.has(n.id);
          const dimmed = isDimmed(n.id);
          const borderColor = isSelected
            ? "var(--navy)"
            : isUp
              ? "var(--crimson)"
              : isDown
                ? "var(--navy)"
                : "var(--border)";
          return (
            <g
              key={n.id}
              transform={`translate(${p.x},${p.y})`}
              opacity={dimmed ? 0.3 : 1}
              onClick={() => onSelect?.(n.id)}
              style={{ cursor: onSelect ? "pointer" : "default" }}
            >
              <rect
                width={COL_W}
                height={ROW_H}
                rx={2}
                fill="var(--surface)"
                stroke={borderColor}
                strokeWidth={isSelected ? 1.6 : 1}
                strokeDasharray={n.dashedBorder ? "3 2" : undefined}
              />
              <rect width={3} height={ROW_H} fill={healthColor[n.health]} />
              <text
                x={9}
                y={14}
                style={{ fontSize: 10, fontWeight: 600 }}
                className="fill-foreground"
              >
                {truncate(n.label, 20)}
              </text>
              {n.sublabel && (
                <text x={9} y={27} style={{ fontSize: 8.5 }} className="fill-muted-foreground">
                  {truncate(n.sublabel, 24)}
                </text>
              )}
              {n.badge && (
                <g
                  onClick={(e) => {
                    e.stopPropagation();
                    onBadgeClick?.(n.id);
                  }}
                  style={{ cursor: onBadgeClick ? "pointer" : "default" }}
                >
                  <circle cx={COL_W - 9} cy={10} r={7} fill="var(--crimson)" />
                  <text
                    x={COL_W - 9}
                    y={13}
                    textAnchor="middle"
                    style={{ fontSize: 7, fontWeight: 700 }}
                    fill="#fff"
                  >
                    {n.badge}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function pos(map: Map<string, { x: number; y: number }>, id: string) {
  return map.get(id) ?? { x: 0, y: 0 };
}

function truncate(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}
