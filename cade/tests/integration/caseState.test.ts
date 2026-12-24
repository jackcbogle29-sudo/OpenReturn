import { evaluateScenario } from "@openreturn/engine";
import {
  isK1FactKey,
  isK1HoldingFactKey,
  isOtherSharesFactKey,
  makeK1HoldingFactKey,
  type K1FactValue,
} from "@openreturn/engine/facts";
import { loadScenario } from "@openreturn/engine/scenarios";
import { describe, expect, it } from "vitest";
import { buildCaseStateForScenario } from "../../src/mastra/tools/core/caseState";

const alexScenario = await loadScenario("alex");

const { facts: alexFacts, decisions: alexDecisions } = alexScenario;

/* generate-tax-documents renders only when nothing is pending, so these lists gate the hand-off. */
function caseStateFor(
  decisions = alexDecisions,
  facts = alexFacts,
  assumptions: typeof alexFacts = [],
) {
  const scenario = evaluateScenario({
    filing: { id: "alex", taxYear: 2025 },
    facts,
    assumptions,
    decisions,
    authEmail: "alex@example.com",
  });
  return buildCaseStateForScenario(scenario);
}

/* Alex's use tax as an assumption instead of a fact. */
const USE_TAX = "use_tax.owed_amount";
const useTax = alexFacts.find((fact) => fact.key === USE_TAX)!;
const withAssumedUseTax = () =>
  caseStateFor(
    alexDecisions,
    alexFacts.filter((fact) => fact.key !== USE_TAX),
    [{ ...useTax, id: "assumed-use-tax", sourceNote: "About nothing, verbal." }],
  );

const withoutFilingStatus = alexDecisions.filter(
  (decision) => decision.decisionKey !== "decisions.scope.filing_status",
);

describe("case-state pending lists", () => {
  it("are empty for a complete Alex return", () => {
    const { pendingDecisions, pendingFacts, pendingAssumptions, readyToFile } = caseStateFor();
    expect({ pendingDecisions, pendingFacts, pendingAssumptions }).toEqual({
      pendingDecisions: [],
      pendingFacts: [],
      pendingAssumptions: [],
    });
    expect(readyToFile).toBe(true);
  });

  it("list an assumption in use: the return is not ready to file", () => {
    const state = withAssumedUseTax();
    expect(state.pendingFacts).toEqual([]);
    expect(state.pendingAssumptions).toEqual([USE_TAX]);
    expect(state.assumptionsInUse).toEqual([
      { key: USE_TAX, value: useTax.value, sourceNote: "About nothing, verbal." },
    ]);
    expect(state.readyToFile).toBe(false);
  });

  it("name the filing status when it is missing", () => {
    expect(caseStateFor(withoutFilingStatus).pendingDecisions).toEqual([
      "decisions.scope.filing_status",
    ]);
  });
});

describe("case-state wash sale losses", () => {
  it("name the loss the return leaves out, for the basis of the new shares", async () => {
    /* `leilwin` sells 200 plan shares at a $1,200 loss: 150 others got within 30 days take $900 of it. */
    const { facts, decisions } = await loadScenario("leilwin");
    const withOtherShares = (value: number) =>
      caseStateFor(
        decisions,
        facts.map((fact) => (isOtherSharesFactKey(fact.key) ? { ...fact, value } : fact)),
      ).washSaleLosses;
    expect(withOtherShares(0)).toEqual([]);
    expect(withOtherShares(150)).toEqual([
      { description: "BRIGHTWATER INSTRUMENTS INC", dateSold: "03/14/25", lossLeftOut: 900 },
    ]);
  });
});

describe("case-state money", () => {
  it("holds the return's values when nothing is pending", () => {
    expect(caseStateFor().money).toMatchObject({
      totalWages: 79000,
      federalAgi: 79000,
      federalRefund: 585,
      federalOwed: null,
    });
  });

  it("still holds the values while an assumption is in use", () => {
    expect(withAssumedUseTax().money).toMatchObject({ federalRefund: 585 });
  });

  it("is null while the filing status is pending", () => {
    expect(caseStateFor(withoutFilingStatus).money).toBeNull();
  });
});

/* On a later day the K-1 tools' results are gone: the open questions must be here. */
describe("case-state Schedule K-1 questions", () => {
  const stateOf = async (name: string, edit: (facts: typeof alexFacts) => typeof alexFacts) => {
    const { facts, decisions } = await loadScenario(name);
    return caseStateFor(decisions, edit(facts));
  };

  it("list what each K-1 still needs, and where the answer goes", async () => {
    const { k1s, pendingFacts } = await stateOf("gareth", (facts) =>
      facts.filter((fact) => !isK1HoldingFactKey(fact.key)),
    );
    expect(pendingFacts).toEqual([makeK1HoldingFactKey(k1s[0].entityId)]);
    expect(k1s).toHaveLength(1);
    expect(k1s[0].openQuestions.length).toBeGreaterThan(0);
    expect(k1s[0].openQuestions[0].record).toMatch(/^record-k1-holding: owner; .*notOnReturn/);
  });

  it("say why the return cannot take a K-1", async () => {
    const { k1s } = await stateOf("gareth", (facts) =>
      facts.map((fact) =>
        isK1FactKey(fact.key)
          ? {
              ...fact,
              value: { ...(fact.value as K1FactValue), boxes: [{ box: "11", amount: 9 }] },
            }
          : fact,
      ),
    );
    expect(k1s[0].notHandled).toEqual([expect.stringMatching(/box 11/i)]);
  });

  it("are empty for a return with no K-1", () => {
    expect(caseStateFor().k1s).toEqual([]);
  });
});
