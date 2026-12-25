import { describe, expect, it } from "vitest";
import {
  CA_PTE_CREDIT_CARRYOVER_KEY,
  makeCaPteElectiveCreditFactKey,
} from "../../src/facts/index.js";
import { outdatedK1Answers } from "../../src/k1Questions/outdated.js";
import { box1, factsOf, row } from "../helpers/californiaK1Return.js";
import { scenarioHarness } from "../helpers/scenarioHarness.js";
import { bethaminScenario as base } from "../scenarios/synthetic/bethamin/index.js";

/*
 * FTB 3804-CR, General Information E: either spouse can take the credit
 * or the two can split it equally (ca-3804cr-inst-2025::sec::e-limitations::b01).
 * The name on the K-1 alone does not settle an $8,000 joint credit.
 */
const harness = scenarioHarness(base);
const key = makeCaPteElectiveCreditFactKey("elm");
const entity = { entityName: "Elm", entityId: "00-0000080" };
const stated = (credit?: number) => row("state_local_tax", key, { ...entity, credit });

describe("the share of a joint credit on a separate California return", () => {
  it.each(["spouse", "taxpayer"] as const)(
    "asks again even if the K-1 belongs to the %s",
    (owner) => {
      const paper = factsOf("elm", { sCorporation: true, boxes: box1(90000), holding: { owner } });
      const rows = [...paper, stated(8000)];
      const taken = outdatedK1Answers(rows, rows, { joint: false, wasJoint: true, separate: true });
      const credit = taken.find((item) => item.key === key);
      expect(credit?.value).toEqual(entity);
      if (owner === "spouse") {
        const waiting = row("state_local_tax", key, entity);
        const after = outdatedK1Answers([...paper, waiting], [waiting], {
          joint: false,
          separate: true,
        });
        expect(after.map((item) => item.key)).not.toContain(key);
      }
    },
  );
  it("waits without the spouse's paper, then accepts none, half or all", () => {
    const decisions = [
      ...base.decisions.filter(
        (decision) => decision.decisionKey !== "decisions.scope.filing_status",
      ),
      harness.decision("decisions.scope.filing_status", "married_filing_separately"),
    ];
    const facts = [
      ...base.facts
        .filter((fact) => ["wages", "identity"].includes(fact.category))
        .map((fact) =>
          fact.key.endsWith("ssn")
            ? { ...fact, value: fact.key.includes("spouse") ? "666-01-0042" : "666-01-0041" }
            : fact,
        ),
      row("other", CA_PTE_CREDIT_CARRYOVER_KEY, 0),
    ];
    const result = (credit?: number) => harness.evaluate([...facts, stated(credit)], decisions);
    const missing = result();
    expect(missing.pending.pendingFacts).toContain(key);
    expect(missing.value("form-540", "line.64_total_tax")).toBeUndefined();
    for (const share of [0, 4000, 8000]) {
      const run = result(share);
      expect(run.pending.pendingFacts).not.toContain(key);
      expect(run.result.filingInfo.pteCreditRows?.map((item) => item.credit)).toEqual(
        share ? [share] : [],
      );
    }
  });
});
