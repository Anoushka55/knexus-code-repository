/**
 * Validates the CMDB graph for internal consistency. Run with:
 *   npm run verify:model
 */
import assert from "node:assert";

import { customerById, devices } from "../src/lib/aiops/catalog";
import { cis, ciById, relationships } from "../src/lib/aiops/cmdb";
import { getProblems } from "../src/lib/aiops/problems";
import { assetByCi } from "../src/lib/aiops/assets";
import { correlateChanges } from "../src/lib/aiops/changes";
import { preCheck, simulate, singlePointsOfFailure } from "../src/lib/aiops/twin";
import { ask, type AgentContext } from "../src/lib/aiops/agent";

let checks = 0;
function check(name: string, fn: () => void) {
  fn();
  checks += 1;
  console.log(`  ok  ${name}`);
}

console.log("Verifying CMDB model...\n");

check("no duplicate CI ids", () => {
  const seen = new Set<string>();
  for (const c of cis) {
    assert.ok(!seen.has(c.id), `duplicate CI id: ${c.id}`);
    seen.add(c.id);
  }
  assert.strictEqual(seen.size, cis.length);
});

check("every device in catalog.ts has a matching CI", () => {
  for (const d of devices) {
    assert.ok(ciById[d.id], `device ${d.id} has no CI record`);
  }
});

check("every relationship endpoint resolves", () => {
  for (const r of relationships) {
    assert.ok(ciById[r.sourceId], `relationship ${r.id}: unknown source ${r.sourceId}`);
    const targetIsCi = Boolean(ciById[r.targetId]);
    const targetIsCustomer = r.type === "serves" && Boolean(customerById[r.targetId]);
    assert.ok(targetIsCi || targetIsCustomer, `relationship ${r.id}: unknown target ${r.targetId}`);
  }
});

check("every redundancy group has at least two members", () => {
  const groups = new Map<string, number>();
  for (const c of cis) {
    if (!c.redundancyGroup) continue;
    groups.set(c.redundancyGroup, (groups.get(c.redundancyGroup) ?? 0) + 1);
  }
  for (const [group, count] of groups) {
    assert.ok(count >= 2, `redundancy group ${group} has only ${count} member(s)`);
  }
});

/**
 * Fixtures: the exact business-impact figures that were hard-coded in
 * problems.ts before impact was computed by traversing the CMDB graph.
 * Impact is now derived (graph.ts degradationImpact), but the numbers that
 * reach the screen must never drift from these.
 */
const impactFixtures: Record<
  string,
  { services: string[]; customers: string[]; sites: string[]; users: number }
> = {
  "INC-4417": {
    services: ["SVC-SDWAN", "SVC-MPLS", "SVC-SFLO"],
    customers: ["Enterprise-A", "Enterprise-C"],
    sites: ["Mumbai-01"],
    users: 1840,
  },
  "INC-4418": {
    services: ["SVC-MFW", "SVC-EPS", "SVC-SOC"],
    customers: ["Enterprise-C", "Enterprise-F"],
    sites: ["Delhi-04"],
    users: 62,
  },
  "INC-4420": {
    services: ["SVC-MCLOUD", "SVC-CCONN"],
    customers: ["Enterprise-A", "Enterprise-D"],
    sites: ["Pune-02"],
    users: 730,
  },
  "INC-4419": {
    services: ["SVC-SIP", "SVC-EVOICE"],
    customers: ["Enterprise-B", "Enterprise-E"],
    sites: ["Bengaluru-03"],
    users: 410,
  },
  "INC-4421": {
    services: ["SVC-MWIFI"],
    customers: ["Enterprise-D"],
    sites: ["Pune-02"],
    users: 260,
  },
  "INC-4416": {
    services: ["SVC-MPLS"],
    customers: ["Enterprise-C"],
    sites: ["Mumbai-01"],
    users: 180,
  },
};

check("computed impact matches the recorded figures for every scenario", () => {
  const problems = getProblems(0);
  for (const [id, fixture] of Object.entries(impactFixtures)) {
    const p = problems.find((x) => x.id === id);
    assert.ok(p, `problem ${id} not found`);
    assert.deepStrictEqual(
      [...p!.impact.affectedServiceIds].sort(),
      [...fixture.services].sort(),
      `${id}: affectedServiceIds mismatch`,
    );
    assert.deepStrictEqual(
      [...p!.impact.affectedCustomerIds].sort(),
      [...fixture.customers].sort(),
      `${id}: affectedCustomerIds mismatch`,
    );
    assert.deepStrictEqual(
      [...p!.impact.affectedSiteIds].sort(),
      [...fixture.sites].sort(),
      `${id}: affectedSiteIds mismatch`,
    );
    assert.strictEqual(p!.impact.usersAffected, fixture.users, `${id}: usersAffected mismatch`);
  }
});

check("every device has an asset record except the deliberately unmanaged EP-DEL-2291", () => {
  for (const d of devices) {
    if (d.id === "EP-DEL-2291") {
      assert.ok(!assetByCi[d.id], `EP-DEL-2291 should have no asset record (unmanaged)`);
      continue;
    }
    assert.ok(assetByCi[d.id], `device ${d.id} has no asset record`);
  }
});

check("change correlation matches the calibrated story facts", () => {
  const forDel = correlateChanges("INC-4418", 0);
  const chg7731 = forDel.find((c) => c.changeId === "CHG-7731");
  assert.ok(chg7731, "CHG-7731 should correlate with INC-4418");
  assert.strictEqual(chg7731!.minutesBeforeProblem, 40);
  assert.strictEqual(chg7731!.likelihood, "Possible");

  const forMum = correlateChanges("INC-4417", 0);
  const chg7702 = forMum.find((c) => c.changeId === "CHG-7702");
  assert.ok(chg7702, "CHG-7702 should correlate with INC-4417");
  assert.strictEqual(chg7702!.relation, "Same CI");
  assert.strictEqual(chg7702!.likelihood, "Possible");
});

check("digital twin calibrated outcomes reproduce exactly", () => {
  const primaryFails = simulate({
    failedCiIds: ["WAN-EDGE-MUM-07"],
    degradedCiIds: [],
    loadGrowthPct: 0,
    addedUsers: [],
  });
  assert.strictEqual(primaryFails.impact.usersAffected, 0, "failover should absorb with no impact");
  const secondary = primaryFails.utilisation.find((u) => u.ciId === "CKT-MUM-05-SEC");
  assert.ok(secondary, "secondary circuit utilisation missing");
  assert.ok(
    secondary!.simulatedPct >= 75 && secondary!.simulatedPct <= 82,
    `expected secondary ~78%, got ${secondary!.simulatedPct}`,
  );

  const withGrowth = simulate({
    failedCiIds: ["WAN-EDGE-MUM-07"],
    degradedCiIds: [],
    loadGrowthPct: 20,
    addedUsers: [],
  });
  const secondaryGrowth = withGrowth.utilisation.find((u) => u.ciId === "CKT-MUM-05-SEC");
  assert.ok(
    secondaryGrowth!.simulatedPct >= 90 && secondaryGrowth!.simulatedPct <= 98,
    `expected secondary ~95% with growth, got ${secondaryGrowth!.simulatedPct}`,
  );

  const bothFail = simulate({
    failedCiIds: ["WAN-EDGE-MUM-07", "WAN-EDGE-MUM-12"],
    degradedCiIds: [],
    loadGrowthPct: 0,
    addedUsers: [],
  });
  assert.deepStrictEqual(
    [...bothFail.impact.impactedServiceIds].sort(),
    ["SVC-MPLS", "SVC-SDWAN", "SVC-SFLO"],
    "both-WAN-paths-fail should match INC-4417's affected services",
  );

  const pc101 = preCheck("ACT-101");
  assert.strictEqual(pc101.verdict, "Safe with warning");
  const pc102 = preCheck("ACT-102");
  assert.strictEqual(pc102.verdict, "Unsafe");

  const spofs = singlePointsOfFailure().map((s) => s.ciId);
  assert.ok(spofs.includes("FW-DEL-01"), "FW-DEL-01 should be a single point of failure");
  assert.ok(spofs.includes("DSW-KOL-01"), "DSW-KOL-01 should be a single point of failure");
});

check("the scripted copilot walkthrough still works", () => {
  let ctx: AgentContext = { shift: 0, lastIntent: null };
  const r1 = ask("Why is SD-WAN health declining in Mumbai?", ctx);
  assert.match(r1.response.text, /WAN-EDGE-MUM-07|packet loss|Mumbai-01/i);
  ctx = { shift: 0, lastIntent: r1.intent, lastEntity: r1.entity };

  const r2 = ask("What do you recommend?", ctx);
  assert.strictEqual(r2.intent, "recommend");
  ctx = { shift: 0, lastIntent: r2.intent, lastEntity: r2.entity };

  const r3 = ask("Execute it.", ctx);
  assert.strictEqual(r3.intent, "execute");
  ctx = { shift: 0, lastIntent: r3.intent, lastEntity: r3.entity };

  const r4 = ask("Did it work?", ctx);
  assert.strictEqual(r4.intent, "verify");
  assert.ok(r4.response.verification);
});

check("new copilot intents answer with computed numbers", () => {
  const blast = ask("What's the blast radius if WAN-EDGE-MUM-07 fails?", {
    shift: 0,
    lastIntent: null,
  });
  assert.strictEqual(blast.intent, "blast_radius");
  assert.strictEqual(blast.entity, "WAN-EDGE-MUM-07");

  const followUp = ask("And if the backup fails too?", {
    shift: 0,
    lastIntent: blast.intent,
    lastEntity: blast.entity,
  });
  assert.strictEqual(followUp.intent, "blast_radius");
  assert.match(followUp.response.text, /1,840|1840/);

  const changed = ask("What changed before INC-4417?", { shift: 0, lastIntent: null });
  assert.strictEqual(changed.intent, "what_changed");
  assert.ok(changed.response.facts?.some((f) => f.label === "CHG-7702"));

  const spof = ask("What are our single points of failure?", { shift: 0, lastIntent: null });
  assert.strictEqual(spof.intent, "spof");
  assert.ok(spof.response.facts && spof.response.facts.length > 0);

  const growth = ask("What happens if traffic grows 20%?", { shift: 0, lastIntent: null });
  assert.strictEqual(growth.intent, "capacity_whatif");

  const ticket = ask("What's the ServiceNow ticket for INC-4417?", { shift: 0, lastIntent: null });
  assert.strictEqual(ticket.intent, "ticket_status");
  assert.match(ticket.response.text, /INC00/);

  const integrations = ask("Are all integrations healthy?", { shift: 0, lastIntent: null });
  assert.strictEqual(integrations.intent, "integration_health");

  const unmanaged = ask("Are there any unmanaged devices?", { shift: 0, lastIntent: null });
  assert.strictEqual(unmanaged.intent, "unmanaged_devices");
  assert.match(unmanaged.response.text, /EP-DEL-2291/);

  const assetRiskQ = ask("Which assets are most at risk?", { shift: 0, lastIntent: null });
  assert.strictEqual(assetRiskQ.intent, "asset_risk");

  const outOfSupport = ask("Which assets in Mumbai are out of support?", {
    shift: 0,
    lastIntent: null,
  });
  assert.strictEqual(outOfSupport.intent, "assets_out_of_support");
});

console.log(`\n${checks} check groups passed.\n`);

/* Summary */

const byClass = new Map<string, number>();
for (const c of cis) byClass.set(c.ciClass, (byClass.get(c.ciClass) ?? 0) + 1);

const byType = new Map<string, number>();
for (const r of relationships) byType.set(r.type, (byType.get(r.type) ?? 0) + 1);

console.log(`CIs: ${cis.length}`);
for (const [k, v] of [...byClass.entries()].sort()) console.log(`  ${k}: ${v}`);

console.log(`\nRelationships: ${relationships.length}`);
for (const [k, v] of [...byType.entries()].sort()) console.log(`  ${k}: ${v}`);
