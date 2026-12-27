import { evaluateScenario } from "@openreturn/engine";
import { loadScenario } from "@openreturn/engine/scenarios";
import { describe, expect, it } from "vitest";
import { cadeInstructions as instructions } from "../../src/mastra/agents/cade.instructions";
import { deductionsState } from "../../src/mastra/deductions/state";
import { alex, fact } from "./deductionsFixtures";

describe("Cade's return instructions", () => {
  it("puts one residency check for both spouses ahead of California and the pending list", () => {
    const where = instructions.indexOf("Where did you live in 2025?");
    expect(where).toBeGreaterThan(0);
    expect(where).toBeLessThan(instructions.indexOf("walk them in order"));
    expect(where).toBeLessThan(instructions.indexOf("**California payments**"));
    expect(instructions.match(/Where did you live in 2025\?/g)).toHaveLength(1);
    expect(instructions).toContain("both spouses");
    expect(instructions).toContain("never decide from an address");
    expect(instructions).toContain("Skip questions already answered");
  });

  it("accepts confirmed full-year Texans and limits the hand-off to the federal return", () => {
    expect(instructions).not.toContain("MVP only supports this");
    expect(instructions).toContain('"non_resident"');
    expect(instructions).toContain("identity.full_year_texas");
    expect(instructions).toContain("Texas has no individual income tax return.");
    expect(instructions).toContain("Skip all other California questions and defaults");
    expect(instructions).toContain("only the federal refund decision");
    expect(instructions).toContain("omit the California sentence");
  });

  it("checks sources even on a ready return and leaves unsupported cases for review", () => {
    expect(instructions).toContain("For full-year Texans only");
    expect(instructions).toContain("work there, a rental, a business or a sale");
    expect(instructions).toContain("I can’t finish a California nonresident return yet.");
    expect(instructions).toContain("Never say none is due");
    expect(instructions).toContain("must_file_540nr");
    expect(instructions).toContain("separate returns with shared income");
    expect(instructions).toContain("mixed-state couples");
  });

  it("keeps the California filing, payment and coverage questions", () => {
    expect(instructions).toContain("California resident, **full calendar year**");
    expect(instructions).toContain(
      "full-year CA resident with CA-source income above the FTB threshold",
    );
    expect(instructions).toContain(
      "ask whether they made 2025 California estimated tax payments, applied a 2024 California overpayment to 2025, or paid with an extension (FTB 3519).",
    );
    expect(instructions).toContain(
      "Did you have health insurance every month of 2025? Employer-provided coverage, Medicare Part A/C, and Medi-Cal all count.",
    );
    expect(instructions).toContain("California shows $B [refund / balance].");
  });
});

const texas = await loadScenario("falendre");
const confirmation = "identity.full_year_texas";
const amountKey = "state_local_tax.personal_property";
function questions(confirmed?: boolean, amount?: number) {
  const facts = texas.facts.filter(({ key }) => key !== amountKey);
  const answer = (key: string, value: boolean | number, category: string) =>
    facts.push({ ...facts[0]!, key, id: key, category, value });
  if (confirmed !== undefined) answer(confirmation, confirmed, "identity");
  if (amount !== undefined) answer(amountKey, amount, "state_local_tax");
  return deductionsState(
    evaluateScenario({
      filing: { id: "texas", taxYear: texas.taxYear },
      facts,
      decisions: texas.decisions.filter(
        (row) => row.decisionKey !== "decisions.scope.must_file_ca_540",
      ),
      authEmail: null,
    }),
  );
}

describe("the California vehicle question in get-deductions", () => {
  it("drops just that question when everyone confirmed Texas, without assuming a zero", () => {
    const before = questions().next;
    const after = questions(true);
    if (before.step !== "ask_life_questions" || after.next.step !== "ask_life_questions") {
      throw new Error("Expected the opening questions");
    }
    expect(before.questions).toContainEqual({
      id: "ca_vehicle",
      ask: "Did you pay to register a car or other vehicle in California in 2025?",
    });
    expect(after.next.questions).toEqual(before.questions.filter(({ id }) => id !== "ca_vehicle"));
    expect(after.items.find(({ id }) => id === "personal_property_tax")?.amount).toBeNull();
  });

  it("keeps the California questions verbatim with a Texas mailing address", () => {
    const mailing = fact("identity.address.state", "TX", "identity");
    expect(deductionsState(alex([mailing])).next).toEqual(deductionsState(alex()).next);
  });

  it("keeps the question after a correction and preserves federal personal property tax", () => {
    expect(questions(false).next).toEqual(questions().next);
    expect(
      questions(true, 125).items.find(({ id }) => id === "personal_property_tax")?.amount,
    ).toBe(125);
  });
});
