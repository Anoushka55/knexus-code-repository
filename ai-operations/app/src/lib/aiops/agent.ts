import {
  actionById,
  alertCountOf,
  assetRecommendation,
  assetRisk,
  assets,
  buildEvents,
  changeById,
  ciById,
  cis,
  correlateChanges,
  daysToEndOfSupport,
  domainById,
  getProblem,
  getProblems,
  getTicket,
  integrationSummary,
  kpis,
  predictions,
  problemIds,
  reconciliation,
  serviceHealth,
  serviceName,
  siteById,
  simulate,
  singlePointsOfFailure,
  warrantyStatus,
} from "./index";
import { playbookById } from "./predictions";

/**
 * Operational copilot.
 *
 * Replies are composed from the centralized dataset by deterministic intent
 * matching. No external service is called and no model runs in the browser:
 * the agent reads the same numbers the rest of the application renders.
 */

export interface AgentFact {
  label: string;
  value: string;
}

export interface AgentAction {
  label: string;
  /** "execute" advances the simulated remediation conversation. */
  kind: "execute" | "verify" | "link";
  to?: string;
}

export interface AgentResponse {
  text: string;
  facts?: AgentFact[];
  bullets?: string[];
  confidence?: number;
  action?: AgentAction;
  simulated?: boolean;
  /** Marks the message as the outcome of a simulated action. */
  verification?: boolean;
}

export const suggestedQuestions = [
  "Why is SD-WAN health declining in Mumbai?",
  "What's the blast radius if WAN-EDGE-MUM-07 fails?",
  "What changed before INC-4417?",
  "Which assets in Mumbai are out of support?",
  "Which assets are most at risk?",
  "Are there any unmanaged devices?",
  "What are our single points of failure?",
  "What happens if traffic grows 20%?",
  "What's the ServiceNow ticket for INC-4417?",
  "Are all integrations healthy?",
];

type Intent =
  | "sdwan_health"
  | "sla_risk"
  | "largest_incident"
  | "predictions"
  | "recommend"
  | "do_nothing"
  | "execute"
  | "verify"
  | "cloud"
  | "security"
  | "blast_radius"
  | "what_changed"
  | "rollback_change"
  | "assets_out_of_support"
  | "asset_risk"
  | "unmanaged_devices"
  | "spof"
  | "capacity_whatif"
  | "ticket_status"
  | "integration_health"
  | "summary";

const intentKeywords: Record<Intent, string[]> = {
  sdwan_health: ["sd-wan", "sdwan", "mumbai", "declining", "wan health"],
  sla_risk: ["sla", "at risk", "breach", "threshold"],
  largest_incident: ["largest", "biggest", "worst", "caused", "today"],
  predictions: ["predict", "forecast", "future", "going to", "next"],
  recommend: ["recommend", "what should", "best action", "wan-edge-mum-07", "advise"],
  do_nothing: ["do nothing", "nothing", "if we wait", "no action"],
  execute: ["execute", "run it", "do it", "go ahead", "approve", "failover", "fail over"],
  verify: ["verify", "did it work", "confirm", "check"],
  cloud: ["cloud", "capacity saturation", "cpu", "memory", "pune"],
  security: ["security", "anomaly", "endpoint", "firewall", "soc", "delhi", "authentication"],
  blast_radius: ["blast radius", "what breaks", "what happens if", "goes down", "if it fails"],
  what_changed: ["what changed", "recent change", "any changes", "changed before"],
  rollback_change: ["roll it back", "rollback", "roll back"],
  assets_out_of_support: ["out of support", "end of support", "past support", "end of sale"],
  asset_risk: ["asset risk", "most at risk", "riskiest asset", "assets at risk"],
  unmanaged_devices: ["unmanaged", "not in cmdb", "rogue device", "unregistered"],
  spof: ["single point of failure", "single points of failure", "spof"],
  capacity_whatif: ["traffic grow", "grows", "growth", "increase by", "what if traffic"],
  ticket_status: ["ticket", "servicenow", "incident number"],
  integration_health: ["integration", "connector", "integrations healthy"],
  summary: [],
};

/** A CI id mentioned verbatim in the question, longest match first. */
function extractCiId(question: string): string | undefined {
  const upper = question.toUpperCase();
  const matches = cis.filter((c) => upper.includes(c.id.toUpperCase()));
  matches.sort((a, b) => b.id.length - a.id.length);
  return matches[0]?.id;
}

function extractProblemId(question: string): string | undefined {
  const m = question.match(/INC-\d{4}/i);
  const id = m?.[0]?.toUpperCase();
  return id && problemIds.includes(id) ? id : undefined;
}

function extractPercent(question: string): number | undefined {
  const m = question.match(/(\d{1,3})\s?%/);
  return m ? Number(m[1]) : undefined;
}

function detect(question: string, lastIntent: Intent | null): Intent {
  const q = question.toLowerCase();

  // "What do you recommend?" and "Execute it." depend on what came before.
  if (/^(what do you recommend|what now|and then)/.test(q.trim())) return "recommend";

  // Context-dependent follow-ups.
  if (lastIntent === "blast_radius" && /backup.*(fail|too)/.test(q)) return "blast_radius";
  if (lastIntent === "what_changed" && /roll.*back/.test(q)) return "rollback_change";

  // "What breaks if X fails/goes down?" outranks keyword scoring even when X
  // (e.g. a device id) also appears in another intent's keyword list. Kept
  // narrow so it doesn't shadow capacity/growth questions phrased similarly.
  if (
    /blast radius/.test(q) ||
    (/what (breaks|happens) if|if .+ (fails|fail)\b/.test(q) && /fails?|goes down/.test(q))
  ) {
    return "blast_radius";
  }

  let best: Intent = "summary";
  let bestScore = 0;
  for (const [intent, words] of Object.entries(intentKeywords) as [Intent, string[]][]) {
    const score = words.reduce((acc, w) => (q.includes(w) ? acc + w.length : acc), 0);
    if (score > bestScore) {
      bestScore = score;
      best = intent;
    }
  }

  if (best === "summary" && lastIntent === "execute") return "verify";
  return best;
}

export interface AgentContext {
  shift: number;
  /** Intent of the previous exchange, used for follow-up questions. */
  lastIntent: Intent | null;
  /** CI or problem id named in the previous exchange, used for follow-ups. */
  lastEntity?: string | null;
}

export interface AgentResult {
  response: AgentResponse;
  intent: Intent;
  entity?: string | null;
}

export function ask(question: string, ctx: AgentContext): AgentResult {
  const intent = detect(question, ctx.lastIntent);
  const entity = extractCiId(question) ?? extractProblemId(question) ?? ctx.lastEntity ?? undefined;
  const isBackupFollowUp =
    intent === "blast_radius" && /backup.*(fail|too)/.test(question.toLowerCase());
  return {
    response: build(intent, ctx, question, entity, isBackupFollowUp),
    intent,
    entity,
  };
}

function build(
  intent: Intent,
  ctx: AgentContext,
  question: string,
  entity: string | undefined,
  isBackupFollowUp: boolean,
): AgentResponse {
  const { shift } = ctx;
  const k = kpis(shift);

  switch (intent) {
    case "sdwan_health": {
      const p = getProblem("INC-4417", shift);
      if (!p) break;
      const sites = new Set(
        buildEvents(shift)
          .filter((e) => e.scenarioId === "sdwan")
          .map((e) => e.siteId),
      );
      return {
        text: `I found ${p.correlatedEventCount} correlated events across ${sites.size} sites. The dominant pattern is increasing packet loss and latency on the primary WAN path at ${p.siteId}. ${p.impact.affectedServiceIds.length} enterprise services are approaching their SLA threshold.`,
        facts: [
          { label: "Problem", value: `${p.id} · ${p.rootCause}` },
          { label: "Component", value: p.deviceId },
          {
            label: "Correlated events",
            value: `${p.correlatedEventCount} across ${alertCountOf(p)} alerts`,
          },
          { label: "AI confidence", value: `${p.aiConfidence}%` },
        ],
        bullets: [
          "Packet loss, latency, jitter and interface errors are rising together on one circuit.",
          "The secondary path at Mumbai-05 is unaffected, which rules out a shared upstream fault.",
          `Affected: ${p.impact.affectedServiceIds.map(serviceName).join(", ")}.`,
        ],
        confidence: p.aiConfidence,
        action: {
          label: "Open INC-4417 in Correlation Explorer",
          kind: "link",
          to: "/app/correlation",
        },
      };
    }

    case "sla_risk": {
      const health = serviceHealth(shift).filter((h) => h.slaRisk !== "Within SLA");
      const problems = getProblems(shift).filter(
        (p) => p.status !== "Resolved" && p.slaRisk !== "Within SLA",
      );
      return {
        text: `${health.length} services are currently carrying SLA risk, driven by ${problems.length} active problems.`,
        facts: health.slice(0, 5).map((h) => ({
          label: h.name,
          value: `${h.slaRisk} · health ${h.score}`,
        })),
        bullets: problems.map((p) => `${p.id} — ${p.slaDetail}`),
        action: { label: "Open Problems workspace", kind: "link", to: "/app/problems" },
      };
    }

    case "largest_incident": {
      const problems = getProblems(shift)
        .filter((p) => p.status !== "Resolved")
        .sort((a, b) => b.correlatedEventCount - a.correlatedEventCount);
      const top = problems[0];
      if (!top) break;
      return {
        text: `The largest active problem is ${top.id}: ${top.title}. It absorbed ${top.correlatedEventCount} events into a single incident.`,
        facts: [
          { label: "Probable root cause", value: top.rootCause },
          { label: "AI confidence", value: `${top.aiConfidence}%` },
          { label: "Customers affected", value: top.impact.affectedCustomerIds.join(", ") },
          { label: "Users affected", value: top.impact.usersAffected.toLocaleString() },
        ],
        bullets: [top.rootCauseNarrative],
        confidence: top.aiConfidence,
      };
    }

    case "predictions": {
      const nearest = [...predictions].sort((a, b) => a.minutesToImpact - b.minutesToImpact)[0];
      return {
        text: `I am tracking ${predictions.length} degradation patterns projected to cause impact. The nearest is ${nearest.deviceId} on ${serviceName(nearest.serviceId)} at ${nearest.probability}% probability, roughly ${nearest.minutesToImpact} minutes out.`,
        facts: predictions.map((p) => ({
          label: `${p.deviceId} · ${serviceName(p.serviceId)}`,
          value: `${p.probability}% · ${p.minutesToImpact} min`,
        })),
        bullets: [nearest.explanation],
        action: { label: "Open Predictive AI", kind: "link", to: "/app/predictive" },
      };
    }

    case "recommend": {
      const p = getProblem("INC-4417", shift);
      const action = p ? actionById[p.recommendedActionId] : undefined;
      if (!p || !action) break;
      return {
        text: `The highest-confidence action is to fail over critical traffic to the secondary WAN path. AI confidence: ${action.confidence}%.`,
        facts: [
          { label: "Action", value: action.title },
          { label: "Target", value: `${p.deviceId} → WAN-EDGE-MUM-12` },
          { label: "Approval", value: action.approval },
          { label: "Expected outcome", value: action.expectedOutcome },
        ],
        bullets: [action.detail],
        confidence: action.confidence,
        action: { label: "Execute (simulated)", kind: "execute" },
      };
    }

    case "do_nothing": {
      const pred = predictions[0];
      const p = getProblem("INC-4417", shift);
      return {
        text: `If no action is taken, the current trend reaches service-affecting levels in about ${pred.minutesToImpact} minutes at ${pred.probability}% probability.`,
        facts: [
          { label: "Time to impact", value: `${pred.minutesToImpact} minutes` },
          { label: "Probability", value: `${pred.probability}%` },
          { label: "Severity if unhandled", value: pred.severityIfUnhandled },
          { label: "SLA position", value: p ? p.slaDetail : "3 services approaching threshold" },
        ],
        bullets: [
          pred.preventedImpact,
          "The secondary WAN path currently has the headroom to absorb the critical traffic classes.",
        ],
        confidence: pred.probability,
        action: { label: "Execute recommended action (simulated)", kind: "execute" },
      };
    }

    case "execute": {
      const pb = playbookById["PB-01"];
      return {
        text: "Simulation: traffic failover initiated. Critical traffic classes are being re-pointed from WAN-EDGE-MUM-07 to the secondary path on WAN-EDGE-MUM-12.",
        facts: [
          { label: "Playbook", value: `${pb.id} · ${pb.name}` },
          { label: "Approval", value: pb.approval },
          { label: "Mode", value: "Simulated execution" },
          { label: "Verification", value: pb.verification },
        ],
        simulated: true,
        action: { label: "Show verification", kind: "verify" },
      };
    }

    case "verify": {
      return {
        text: "Simulation verified: packet loss reduced and service health restored.",
        facts: [
          { label: "Packet loss", value: "3.4% → 0.11%" },
          { label: "Latency", value: "124ms → 42ms" },
          { label: "Services back inside SLA", value: "3 of 3" },
          { label: "Engineer time saved", value: "34 minutes" },
        ],
        bullets: [
          "No infrastructure was changed. This is a simulated outcome shown for the demonstration.",
        ],
        simulated: true,
        verification: true,
      };
    }

    case "cloud": {
      const p = getProblem("INC-4420", shift);
      const pred = predictions.find((x) => x.scenarioId === "cloud");
      if (!p || !pred) break;
      return {
        text: `${serviceName(p.serviceId)} at ${p.siteId} is building toward capacity saturation on ${p.deviceId}. I put this at ${pred.probability}% probability of degradation, roughly ${pred.minutesToImpact} minutes out.`,
        facts: [
          { label: "Problem", value: `${p.id} · ${p.rootCause}` },
          { label: "AI confidence", value: `${p.aiConfidence}%` },
          {
            label: "Correlated events",
            value: `${p.correlatedEventCount} across ${alertCountOf(p)} alerts`,
          },
          { label: "Recommended action", value: actionById[p.recommendedActionId].title },
        ],
        bullets: [pred.explanation],
        confidence: pred.probability,
      };
    }

    case "security": {
      const p = getProblem("INC-4418", shift);
      if (!p) break;
      return {
        text: `Authentication failures, firewall blocks and endpoint anomalies at ${p.siteId} are rising together. I correlated them into ${p.id} as a ${p.rootCause.toLowerCase()}.`,
        facts: [
          { label: "AI confidence", value: `${p.aiConfidence}%` },
          {
            label: "Correlated events",
            value: `${p.correlatedEventCount} across ${alertCountOf(p)} alerts`,
          },
          { label: "Primary endpoint", value: p.deviceId },
          { label: "Recommended action", value: actionById[p.recommendedActionId].title },
        ],
        bullets: [p.rootCauseNarrative],
        confidence: p.aiConfidence,
      };
    }

    case "blast_radius": {
      const ciId = entity ?? "WAN-EDGE-MUM-07";
      const ci = ciById[ciId];
      if (!ci) break;
      const failedCiIds = [ciId];
      if (isBackupFollowUp && ci.redundancyGroup) {
        for (const other of cis) {
          if (other.id !== ciId && other.redundancyGroup === ci.redundancyGroup) {
            failedCiIds.push(other.id);
          }
        }
      }
      const result = simulate({ failedCiIds, degradedCiIds: [], loadGrowthPct: 0, addedUsers: [] });
      const failover = result.failovers.find((f) => f.failedId === ciId);
      return {
        text: isBackupFollowUp
          ? `If its backup fails too, there is no live path left. ${result.impact.usersAffected.toLocaleString()} users across ${result.impact.impactedServiceIds.length} services would be impacted.`
          : `If ${ciId} fails: ${failover ? failover.reason : "no redundancy group is configured for it."} ${result.impact.usersAffected > 0 ? `${result.impact.usersAffected.toLocaleString()} users would be impacted even after failover.` : "No customer-visible impact is expected."}`,
        facts: [
          { label: "Failover", value: failover?.success ? "Succeeds" : "Fails" },
          { label: "Services impacted", value: String(result.impact.impactedServiceIds.length) },
          { label: "Customers impacted", value: String(result.impact.impactedCustomerIds.length) },
          { label: "Users affected", value: result.impact.usersAffected.toLocaleString() },
        ],
        bullets: result.narrative,
        action: {
          label: "Open in Digital Twin",
          kind: "link",
          to: `/app/digital-twin?ci=${ciId}&scenario=failure`,
        },
      };
    }

    case "what_changed": {
      const problemId = entity && problemIds.includes(entity) ? entity : "INC-4417";
      const correlated = correlateChanges(problemId, shift);
      if (correlated.length === 0) {
        return {
          text: `No changes correlated against ${problemId} or its dependencies in the last 24 hours.`,
        };
      }
      return {
        text: `${correlated.length} change(s) correlate against ${problemId}. The closest in time is ${changeById[correlated[0].changeId]?.title}.`,
        facts: correlated.map((cc) => ({
          label: changeById[cc.changeId]?.id ?? cc.changeId,
          value: `${cc.likelihood} · ${cc.relation}`,
        })),
        bullets: correlated.map((cc) => `${changeById[cc.changeId]?.title}: ${cc.reasoning}`),
        action: { label: "Open Changes", kind: "link", to: "/app/changes" },
      };
    }

    case "rollback_change": {
      const problemId = entity && problemIds.includes(entity) ? entity : "INC-4417";
      const correlated = correlateChanges(problemId, shift)[0];
      const change = correlated ? changeById[correlated.changeId] : undefined;
      return {
        text: change
          ? `A rollback change request would be raised for ${change.id} (${change.title}). This is simulated — no data has been changed.`
          : "No correlated change found to roll back.",
        facts: change
          ? [
              { label: "Change", value: change.id },
              { label: "Type", value: "Emergency rollback" },
              { label: "State", value: "Draft (simulated)" },
            ]
          : undefined,
        simulated: true,
      };
    }

    case "assets_out_of_support": {
      const siteMatch = Object.values(siteById).find((s) =>
        question.toLowerCase().includes(s.name.toLowerCase().split("-")[0]),
      );
      const rows = assets.filter((a) => {
        const ci = ciById[a.ciId];
        if (siteMatch && ci?.siteId !== siteMatch.id) return false;
        const days = daysToEndOfSupport(a.ciId);
        return warrantyStatus(a.ciId) === "Out of warranty" || (days !== undefined && days < 0);
      });
      return {
        text: `${rows.length} asset(s)${siteMatch ? ` at ${siteMatch.name}` : ""} are out of warranty or past end of support.`,
        facts: rows.slice(0, 6).map((a) => ({
          label: a.ciId,
          value: `${warrantyStatus(a.ciId)} · EoS ${a.endOfSupport}`,
        })),
        action: { label: "Open Asset Inventory", kind: "link", to: "/app/assets" },
      };
    }

    case "asset_risk": {
      const ranked = assets
        .map((a) => ({ ciId: a.ciId, risk: assetRisk(a.ciId, shift) }))
        .sort((a, b) => b.risk.score - a.risk.score)
        .slice(0, 5);
      return {
        text: `The highest-risk assets today are ${ranked.map((r) => r.ciId).join(", ")}.`,
        facts: ranked.map((r) => ({
          label: r.ciId,
          value: `score ${r.risk.score} · ${assetRecommendation(r.ciId)}`,
        })),
        bullets: ranked.flatMap((r) =>
          r.risk.drivers.slice(0, 1).map((d) => `${r.ciId}: ${d.label}`),
        ),
        action: { label: "Open Asset Inventory", kind: "link", to: "/app/assets" },
      };
    }

    case "unmanaged_devices": {
      const found = reconciliation.filter((r) => r.kind === "Discovered, not in CMDB");
      return {
        text:
          found.length === 0
            ? "No unmanaged devices found."
            : `${found.length} unmanaged device(s) found. ${found[0].discoveredId} was first seen via discovery with no asset record and no owner.`,
        facts: found.map((r) => ({ label: r.discoveredId, value: r.detail })),
        bullets: found
          .filter((r) => r.linkedProblemId)
          .map((r) => `Linked to ${r.linkedProblemId}: ${r.suggestedAction}`),
        action: { label: "Open Discovery", kind: "link", to: "/app/discovery" },
      };
    }

    case "spof": {
      const list = singlePointsOfFailure().slice(0, 5);
      return {
        text: `I count ${singlePointsOfFailure().length} single points of failure. The top one by users affected is ${list[0]?.ciId}.`,
        facts: list.map((s) => ({
          label: s.ciId,
          value: `${s.usersAffected.toLocaleString()} users · ${s.recommendation}`,
        })),
        action: { label: "Open Digital Twin", kind: "link", to: "/app/digital-twin?scenario=spof" },
      };
    }

    case "capacity_whatif": {
      const pct = extractPercent(question) ?? 20;
      const result = simulate({
        failedCiIds: [],
        degradedCiIds: [],
        loadGrowthPct: pct,
        addedUsers: [],
      });
      const hottest = result.utilisation[0];
      return {
        text: `With ${pct}% traffic growth, the hottest path is ${hottest?.ciId} at ${hottest?.simulatedPct}% (${hottest?.status}).`,
        facts: result.utilisation.slice(0, 5).map((u) => ({
          label: u.ciId,
          value: `${u.simulatedPct}% · ${u.status}`,
        })),
        bullets: result.narrative,
        action: {
          label: "Open Digital Twin",
          kind: "link",
          to: "/app/digital-twin?scenario=capacity",
        },
      };
    }

    case "ticket_status": {
      const problemId = entity && problemIds.includes(entity) ? entity : "INC-4417";
      const ticket = getTicket(problemId, shift);
      if (!ticket) break;
      return {
        text: `${problemId} is tracked as ${ticket.id} in ServiceNow, currently ${ticket.state}, assigned to ${ticket.assignmentGroup}.`,
        facts: [
          { label: "Ticket", value: ticket.id },
          { label: "State", value: ticket.state },
          { label: "Assignment group", value: ticket.assignmentGroup },
          { label: "Urgency / Impact", value: `${ticket.urgency} / ${ticket.impact}` },
        ],
        bullets: [ticket.workNotes[0]?.text].filter(Boolean) as string[],
        simulated: true,
      };
    }

    case "integration_health": {
      const s = integrationSummary(shift);
      return {
        text:
          s.degraded + s.error + s.paused === 0
            ? `All ${s.total} integrations are connected and healthy.`
            : `${s.connected} of ${s.total} integrations are healthy. ${s.degraded} degraded, ${s.error} in error.`,
        facts: [
          { label: "Connected", value: String(s.connected) },
          { label: "Degraded", value: String(s.degraded) },
          { label: "Error", value: String(s.error) },
          { label: "Paused", value: String(s.paused) },
        ],
        action: { label: "Open Integrations Hub", kind: "link", to: "/app/integrations" },
      };
    }

    default:
      break;
  }

  // Situational summary.
  const worst = getProblems(shift)
    .filter((p) => p.status !== "Resolved")
    .sort((a, b) => b.correlatedEventCount - a.correlatedEventCount)[0];
  return {
    text: `I am watching ${k.activeProblems} active problems across ${Object.keys(domainById).length} operational domains, with ${k.slaRisks} carrying SLA risk and ${k.predictedIncidents} predicted incidents ahead. ${worst ? `The one I would look at first is ${worst.id} at ${siteById[worst.siteId]?.name ?? worst.siteId}.` : ""}`,
    facts: [
      { label: "Active problems", value: `${k.activeProblems} (${k.bySeverity.P1} P1)` },
      { label: "Events correlated", value: String(k.eventsCorrelated) },
      { label: "Services at risk", value: `${k.servicesAtRisk} of ${k.totalServices}` },
      { label: "Nearest predicted impact", value: `${k.nearestImpactMinutes} minutes` },
    ],
  };
}
