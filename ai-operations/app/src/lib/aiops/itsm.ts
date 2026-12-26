import type {
  ChangeRequest,
  CmdbUpdate,
  ItsmTicket,
  ItsmWorkNote,
  Notification,
  Problem,
} from "./types";
import { actionById, getProblem, getProblems, problemIds } from "./problems";
import { playbooks } from "./predictions";
import { preCheck } from "./twin";

/**
 * The closed loop: ITSM tickets, change requests, notifications and CMDB
 * write-back. Every outbound action here is simulated — no real ServiceNow,
 * Teams, Slack or PagerDuty connection exists.
 */

const assignmentGroupByDomain: Record<string, string> = {
  connectivity: "Network Operations",
  cloud: "Cloud Operations",
  communication: "Voice Operations",
  infrastructure: "Infrastructure Operations",
  security: "Security Operations (SOC)",
};

const ticketNumberByProblem: Record<string, string> = Object.fromEntries(
  problemIds.map((id, i) => [id, `INC00${(12340 + i * 7).toString()}`]),
);

function ticketStateFor(status: Problem["status"]): ItsmTicket["state"] {
  switch (status) {
    case "Open":
      return "New";
    case "Investigating":
    case "Mitigating":
      return "In Progress";
    case "Awaiting Approval":
      return "On Hold";
    case "Resolved":
      return "Resolved";
    default:
      return "New";
  }
}

const stageReached: Record<Problem["status"], number> = {
  Open: 1,
  Investigating: 2,
  Mitigating: 3,
  "Awaiting Approval": 2,
  Resolved: 5,
};

function workNotesFor(p: Problem): ItsmWorkNote[] {
  const action = actionById[p.recommendedActionId];
  const notes: ItsmWorkNote[] = [
    {
      minutesAgo: p.openedMinutesAgo,
      text: `Correlated ${p.correlatedEventCount} events into ${p.id}. Probable root cause: ${p.rootCause} (${p.aiConfidence}% confidence).`,
    },
  ];
  const reached = stageReached[p.status];
  if (reached >= 2 && action) {
    notes.push({
      minutesAgo: Math.round(p.openedMinutesAgo * 0.6),
      text: `Recommended action: ${action.title}. Expected outcome: ${action.expectedOutcome}`,
    });
  }
  if (reached >= 3) {
    notes.push({
      minutesAgo: Math.round(p.openedMinutesAgo * 0.35),
      text: `Action approved and in progress.`,
    });
  }
  if (reached >= 5) {
    notes.push({
      minutesAgo: Math.round(p.openedMinutesAgo * 0.1),
      text: `Resolved by automated remediation; verification passed.`,
    });
  }
  return notes.sort((a, b) => b.minutesAgo - a.minutesAgo);
}

/** ITSM tickets for every problem, as they stand `shift` minutes into the simulation. */
export function getTickets(shift = 0): ItsmTicket[] {
  return getProblems(shift).map((p) => ({
    id: ticketNumberByProblem[p.id] ?? `INC00${p.id.replace(/\D/g, "")}`,
    problemId: p.id,
    system: "ServiceNow",
    createdMinutesAgo: Math.max(0, p.openedMinutesAgo - 2),
    state: ticketStateFor(p.status),
    assignmentGroup: assignmentGroupByDomain[p.domainId] ?? "Network Operations",
    cmdbCi: p.deviceId,
    urgency: p.severity === "P1" ? 1 : p.severity === "P2" ? 2 : 3,
    impact: p.severity === "P1" ? 1 : p.severity === "P2" ? 2 : 3,
    workNotes: workNotesFor(p),
  }));
}

export function getTicket(problemId: string, shift = 0) {
  return getTickets(shift).find((t) => t.problemId === problemId);
}

/** Outbound notifications for every problem, as they stand at `shift`. */
export function getNotifications(shift = 0): Notification[] {
  const out: Notification[] = [];
  for (const p of getProblems(shift)) {
    const minutesAgo = Math.max(0, p.openedMinutesAgo - 1);
    if (p.severity === "P1") {
      out.push({
        id: `NTF-${p.id}-PD`,
        channel: "PagerDuty",
        target: assignmentGroupByDomain[p.domainId] ?? "On-call",
        minutesAgo,
        problemId: p.id,
        text: `Paged on-call for ${p.id} (P1): ${p.title}`,
      });
      out.push({
        id: `NTF-${p.id}-TEAMS`,
        channel: "Teams",
        target: "#ops-p1-bridge",
        minutesAgo,
        problemId: p.id,
        text: `${p.id} opened a P1 bridge: ${p.title}`,
      });
    } else if (p.severity === "P2") {
      out.push({
        id: `NTF-${p.id}-TEAMS`,
        channel: "Teams",
        target: "#ops-notifications",
        minutesAgo,
        problemId: p.id,
        text: `${p.id}: ${p.title}`,
      });
    }
    if (p.domainId === "security") {
      out.push({
        id: `NTF-${p.id}-SLACK`,
        channel: "Slack",
        target: "#soc-triage",
        minutesAgo,
        problemId: p.id,
        text: `Correlated case raised for ${p.id}: ${p.title}`,
      });
    }
  }
  return out.sort((a, b) => a.minutesAgo - b.minutesAgo);
}

/* Change requests, one per playbook with an approval stage. */

export const changeRequests: ChangeRequest[] = playbooks.map((pb) => {
  const linkedProblem = pb.linkedProblemId ? getProblem(pb.linkedProblemId) : undefined;
  const actionId = linkedProblem?.recommendedActionId;
  const twin = actionId ? preCheck(actionId) : undefined;
  return {
    id: `CHG-PB-${pb.id.slice(3)}`,
    playbookId: pb.id,
    problemId: pb.linkedProblemId ?? "",
    type: pb.id === "PB-01" || pb.id === "PB-05" ? "Standard" : "Normal",
    state: "Draft",
    approvers: [
      {
        name:
          pb.domainId === "security"
            ? "R. Iyer"
            : pb.domainId === "cloud"
              ? "N. Sharma"
              : "A. Mehta",
        role: `${assignmentGroupByDomain[pb.domainId] ?? "Operations"} Lead`,
      },
    ],
    riskAssessment:
      pb.autonomyLevel === "Agentic"
        ? "Low risk: pre-approved, automated, reversible action with no customer-facing cutover."
        : "Medium risk: customer-facing service change. Executed in a maintenance window with a tested backout plan.",
    backoutPlan: `Revert to the pre-change state (${pb.trigger.toLowerCase()} baseline) and re-open ${pb.linkedProblemId ?? "the linked problem"} if verification fails.`,
    twinPreCheck: twin ? `${twin.verdict}: ${twin.findings[0]}` : undefined,
  };
});

export const changeRequestByPlaybook: Record<string, ChangeRequest> = Object.fromEntries(
  changeRequests.map((c) => [c.playbookId, c]),
);

/* CMDB write-backs. Narrated, not applied to the live CMDB — the graph's
 * calibrated numbers stay stable regardless of playbook interaction state. */

export interface ActivityEntry {
  id: string;
  minutesAgo: number;
  kind: "ticket" | "notification" | "change-request" | "cmdb-update";
  text: string;
}

/** Reverse-chronological outbound activity feed for the Control Tower and Integrations Hub. */
export function outboundActivityFeed(shift = 0): ActivityEntry[] {
  const out: ActivityEntry[] = [];
  for (const t of getTickets(shift)) {
    out.push({
      id: `act-${t.id}`,
      minutesAgo: t.createdMinutesAgo,
      kind: "ticket",
      text: `${t.id} created in ServiceNow for ${t.problemId}, assigned to ${t.assignmentGroup}`,
    });
  }
  for (const n of getNotifications(shift)) {
    out.push({
      id: `act-${n.id}`,
      minutesAgo: n.minutesAgo,
      kind: "notification",
      text: `${n.channel} → ${n.target}: ${n.text}`,
    });
  }
  return out.sort((a, b) => a.minutesAgo - b.minutesAgo).slice(0, 25);
}

export const cmdbUpdatesByPlaybook: Record<string, CmdbUpdate[]> = {
  "PB-01": [
    {
      id: "UPD-001",
      ciId: "WAN-EDGE-MUM-12",
      field: "role",
      from: "secondary",
      to: "primary (active)",
      minutesAgo: 2,
      source: "Playbook",
    },
    {
      id: "UPD-002",
      ciId: "WAN-EDGE-MUM-07",
      field: "operationalStatus",
      from: "Degraded",
      to: "Degraded (failed over)",
      minutesAgo: 2,
      source: "Playbook",
    },
  ],
};
