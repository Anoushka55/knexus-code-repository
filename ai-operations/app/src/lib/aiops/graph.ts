import type { CiRelationship, RelationshipType } from "./types";
import { ciById, cis, relationships } from "./cmdb";
import { customerById } from "./catalog";

/**
 * Pure graph traversal over the CMDB. Nothing here depends on `shift`; the
 * same failed-CI set always produces the same result, so it is safe to
 * memoise by input key.
 */

/** Edge types that carry operational impact when their target fails. */
const IMPACT_EDGE_TYPES: RelationshipType[] = [
  "depends_on",
  "runs_on",
  "uplinks_to",
  "connects_to",
];

function buildAdjacency() {
  const forward = new Map<string, string[]>();
  const reverse = new Map<string, string[]>();
  for (const r of relationships) {
    if (!IMPACT_EDGE_TYPES.includes(r.type)) continue;
    if (!forward.has(r.sourceId)) forward.set(r.sourceId, []);
    forward.get(r.sourceId)!.push(r.targetId);
    if (!reverse.has(r.targetId)) reverse.set(r.targetId, []);
    reverse.get(r.targetId)!.push(r.sourceId);
  }
  // Deterministic neighbour order regardless of insertion order.
  for (const list of forward.values()) list.sort();
  for (const list of reverse.values()) list.sort();
  return { forward, reverse };
}

const { forward: forwardAdj, reverse: reverseAdj } = buildAdjacency();

function bfsCollect(startId: string, adj: Map<string, string[]>): Set<string> {
  const visited = new Set<string>();
  const queue = [startId];
  while (queue.length) {
    const id = queue.shift()!;
    for (const next of adj.get(id) ?? []) {
      if (visited.has(next)) continue;
      visited.add(next);
      queue.push(next);
    }
  }
  return visited;
}

const upstreamCache = new Map<string, Set<string>>();
/** CIs that depend on `ciId`, directly or transitively. Excludes `ciId` itself. */
export function upstreamOf(ciId: string): Set<string> {
  const cached = upstreamCache.get(ciId);
  if (cached) return cached;
  const result = bfsCollect(ciId, reverseAdj);
  upstreamCache.set(ciId, result);
  return result;
}

const downstreamCache = new Map<string, Set<string>>();
/** CIs that `ciId` depends on, directly or transitively. Excludes `ciId` itself. */
export function downstreamOf(ciId: string): Set<string> {
  const cached = downstreamCache.get(ciId);
  if (cached) return cached;
  const result = bfsCollect(ciId, forwardAdj);
  downstreamCache.set(ciId, result);
  return result;
}

/** Undirected adjacency (either direction of an impact edge) for path-finding. */
const undirectedAdj = new Map<string, string[]>();
for (const c of cis) undirectedAdj.set(c.id, []);
for (const r of relationships) {
  if (!IMPACT_EDGE_TYPES.includes(r.type)) continue;
  undirectedAdj.get(r.sourceId)?.push(r.targetId);
  undirectedAdj.get(r.targetId)?.push(r.sourceId);
}
for (const list of undirectedAdj.values()) list.sort();

const pathCache = new Map<string, string[] | undefined>();
/** Shortest dependency path between two CIs (BFS, deterministic tie-break by id). */
export function pathBetween(fromId: string, toId: string): string[] | undefined {
  const key = `${fromId}>${toId}`;
  if (pathCache.has(key)) return pathCache.get(key);
  if (fromId === toId) {
    pathCache.set(key, [fromId]);
    return [fromId];
  }
  const prev = new Map<string, string>();
  const visited = new Set<string>([fromId]);
  const queue = [fromId];
  let found = false;
  while (queue.length && !found) {
    const id = queue.shift()!;
    for (const next of undirectedAdj.get(id) ?? []) {
      if (visited.has(next)) continue;
      visited.add(next);
      prev.set(next, id);
      if (next === toId) {
        found = true;
        break;
      }
      queue.push(next);
    }
  }
  if (!found) {
    pathCache.set(key, undefined);
    return undefined;
  }
  const path = [toId];
  let cur = toId;
  while (cur !== fromId) {
    cur = prev.get(cur)!;
    path.push(cur);
  }
  path.reverse();
  pathCache.set(key, path);
  return path;
}

/** True when another member of ciId's redundancy group is live and not in failedIds. */
export function hasLiveBackup(ciId: string, failedIds: Set<string>): boolean {
  const ci = ciById[ciId];
  if (!ci?.redundancyGroup) return false;
  return cis.some(
    (c) =>
      c.id !== ciId &&
      c.redundancyGroup === ci.redundancyGroup &&
      !failedIds.has(c.id) &&
      c.operationalStatus !== "Down" &&
      c.operationalStatus !== "Retired",
  );
}

export interface BlastRadiusPath {
  from: string;
  to: string;
  via: string[];
}

export interface BlastRadiusResult {
  impactedCiIds: string[];
  impactedServiceIds: string[];
  impactedCustomerIds: string[];
  impactedSiteIds: string[];
  usersAffected: number;
  paths: BlastRadiusPath[];
  absorbedByRedundancy: { ciId: string; backupId: string }[];
}

function serveEdgesFrom(sourceIds: Set<string>): CiRelationship[] {
  return relationships.filter((r) => r.type === "serves" && sourceIds.has(r.sourceId));
}

function summariseImpact(
  effectiveFailedIds: string[],
  impactedCiIds: Set<string>,
  absorbedByRedundancy: { ciId: string; backupId: string }[],
  siteFilter?: Set<string>,
): BlastRadiusResult {
  const allIds = [...impactedCiIds];
  const impactedServiceIds = [
    ...new Set(allIds.filter((id) => ciById[id]?.ciClass === "Business Service")),
  ].sort();

  const impactedSiteIds = [
    ...new Set(allIds.map((id) => ciById[id]?.siteId).filter((s): s is string => Boolean(s))),
  ].sort();

  // "serves" edges reachable from the impacted set, optionally narrowed to a
  // site filter so service-level fan-out doesn't inflate counts for CIs that
  // depend on a shared business service from an unrelated site.
  const serveSource = siteFilter
    ? new Set(allIds.filter((id) => !ciById[id]?.siteId || siteFilter.has(ciById[id]!.siteId!)))
    : impactedCiIds;
  const serves = serveEdgesFrom(serveSource);

  const customerIds = new Set<string>();
  let usersAffected = 0;
  for (const edge of serves) {
    if (!customerById[edge.targetId]) continue;
    customerIds.add(edge.targetId);
    usersAffected += edge.usersServed ?? 0;
  }

  const paths: BlastRadiusPath[] = [];
  for (const failedId of effectiveFailedIds) {
    for (const serviceId of impactedServiceIds) {
      const path = pathBetween(failedId, serviceId);
      if (path && path.length > 1) {
        paths.push({ from: failedId, to: serviceId, via: path.slice(1, -1) });
      }
    }
  }

  return {
    impactedCiIds: allIds.sort(),
    impactedServiceIds,
    impactedCustomerIds: [...customerIds].sort(),
    impactedSiteIds,
    usersAffected,
    paths,
    absorbedByRedundancy,
  };
}

/**
 * Impact of one or more CIs failing outright. When `respectRedundancy` is
 * true, a failed CI with a live backup does not propagate impact — the
 * backup is assumed to already be carrying (or able to carry) its traffic.
 */
export function blastRadius(
  failedIds: string[],
  opts: { respectRedundancy?: boolean; siteFilter?: string[] } = {},
): BlastRadiusResult {
  const failedSet = new Set(failedIds);
  const absorbedByRedundancy: { ciId: string; backupId: string }[] = [];
  const effectiveFailedIds: string[] = [];

  for (const id of failedIds) {
    if (opts.respectRedundancy && hasLiveBackup(id, failedSet)) {
      const ci = ciById[id];
      const backup = cis.find(
        (c) => c.id !== id && c.redundancyGroup === ci?.redundancyGroup && !failedSet.has(c.id),
      );
      if (backup) {
        absorbedByRedundancy.push({ ciId: id, backupId: backup.id });
        continue;
      }
    }
    effectiveFailedIds.push(id);
  }

  const impactedCiIds = new Set<string>();
  for (const id of effectiveFailedIds) {
    impactedCiIds.add(id);
    for (const up of upstreamOf(id)) impactedCiIds.add(up);
  }

  const siteFilter = opts.siteFilter ? new Set(opts.siteFilter) : undefined;
  return summariseImpact(effectiveFailedIds, impactedCiIds, absorbedByRedundancy, siteFilter);
}

/**
 * Impact of one CI being degraded (not down). Degradation propagates even
 * when a live backup exists, because the backup is not yet carrying the
 * traffic — this is the INC-4417 case: the primary path is degraded and
 * failover has not happened. An optional site filter narrows "serves" fan-out
 * to a specific site, the way a correlated problem's recorded impact does.
 */
export function degradationImpact(ciId: string, siteFilter?: string[]): BlastRadiusResult {
  const impactedCiIds = new Set<string>([ciId, ...upstreamOf(ciId)]);
  return summariseImpact([ciId], impactedCiIds, [], siteFilter ? new Set(siteFilter) : undefined);
}

/** The first common CI two CIs both depend on, or undefined. */
export function sharedUpstream(ciIdA: string, ciIdB: string): string | undefined {
  const a = downstreamOf(ciIdA);
  const b = downstreamOf(ciIdB);
  const shared = [...a].filter((id) => b.has(id)).sort();
  // Prefer the nearest shared node to A, measured by path length.
  let best: string | undefined;
  let bestLen = Infinity;
  for (const id of shared) {
    const path = pathBetween(ciIdA, id);
    if (path && path.length < bestLen) {
      bestLen = path.length;
      best = id;
    }
  }
  return best;
}
