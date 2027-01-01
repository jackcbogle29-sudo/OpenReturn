/*
 * "If you are a nonresident of California and received income in 2025 with
 * sources in California, go to Step 1" (ca-540nr-booklet-2025::sec::do-i-have-to-file::b01).
 * An unanswered source question is different from a decision not to file.
 */
import { describe, expect, it } from "vitest";
import {
  RENTAL_KEYS,
  caCaliforniaAmountKey,
  makeRentalFactKey,
  makeW2FactKey,
} from "../../../../../src/facts/index.js";
import { pendingInputs, readyToFile } from "../../../../../src/index.js";
import { alexScenario } from "../../../../scenarios/alex/index.js";
import { androlScenario as joint } from "../../../../scenarios/synthetic/androl/index.js";
import { falendreScenario as texas } from "../../../../scenarios/synthetic/falendre/index.js";
import { haviarScenario } from "../../../../scenarios/synthetic/haviar/index.js";
import { pritalleScenario } from "../../../../scenarios/synthetic/pritalle/index.js";
import { evaluateVariant } from "./variant.js";

const residency = "decisions.scope.ca_residency";
const source = "decisions.scope.has_ca_source_income";
const resident = "decisions.scope.must_file_ca_540";
const nonresident = "decisions.scope.must_file_540nr";
const unanswered = { [resident]: undefined, [source]: undefined };
const noSource = { [resident]: undefined, [source]: false };

type Run = ReturnType<typeof evaluateVariant>;
const filed = (run: Run) => [...run.result.forms.keys()].filter(run.files).sort();
const california = (run: Run) =>
  filed(run).filter((id) => run.result.forms.get(id)?.jurisdiction === "state-ca");

function check(run: Run, ...questions: string[]) {
  expect.soft(run.pending).toEqual(questions);
  expect.soft(readyToFile(pendingInputs(run.result))).toBe(questions.length === 0);
}

function californiaWages(scenario: typeof texas, employer: string, amount: number) {
  const key = makeW2FactKey(employer);
  const wages = scenario.facts.find((row) => row.key === key)!.value as Record<string, unknown>;
  return { [key]: { ...wages, box15: "CA", box16: amount } };
}

const wages = californiaWages(texas, "balcones-structural", 50000);

describe("a full-year nonresident", () => {
  it("asks only about source when the records do not settle it", () => {
    const run = evaluateVariant(texas, {}, unanswered);
    check(run, source);
    expect(run.files("form-540")).toBe(false);
    expect(run.files("form-540nr")).toBeUndefined();
  });

  it("accepts no California income without changing any federal line", () => {
    const original = evaluateVariant(texas, {}, { [resident]: false, [source]: undefined });
    const run = evaluateVariant(texas, {}, noSource);
    check(run);
    expect(filed(run)).toEqual(["form-1040", "schedule-a"]);
    expect(run.value("form-1040.line.24")).toBe(25361);
    for (const id of filed(run)) {
      expect(run.result.forms.get(id)?.fields.map((field) => field.result)).toEqual(
        original.result.forms.get(id)?.fields.map((field) => field.result),
      );
    }
    expect(run.result.forms.get("form-540nr")?.mustFileDerivation?.rule).toContain(source);
  });

  it("asks only about 540NR when the person reports California income", () => {
    check(evaluateVariant(texas, {}, { ...unanswered, [source]: true }), nonresident);
  });

  it.each([undefined, false])("a California W-2 overrides a source answer of %s", (answer) => {
    check(evaluateVariant(texas, wages, { ...unanswered, [source]: answer }), nonresident);
  });

  it("a stated California amount overrides a no", () => {
    check(evaluateVariant(texas, { [caCaliforniaAmountKey("1a")]: 50000 }, noSource), nonresident);
  });

  it.each([{}, wages])("an explicit 540NR no settles filing even after a new W-2 (%#)", (facts) => {
    const run = evaluateVariant(texas, facts, { ...unanswered, [nonresident]: false });
    check(run);
    expect(california(run)).toEqual([]);
  });

  it("asks the source question even when Fresno rent is the only clue", () => {
    const rental = {
      propertyType: "single_family",
      address: { street: "1 Example Lane", city: "Fresno", state: "CA", zip: "93701" },
      fairRentalDays: 365,
      personalUseDays: 0,
      rentsReceived: 12000,
      expenses: {},
      activeParticipation: true,
      materiallyParticipated: false,
      allInvestmentAtRisk: true,
      tradeOrBusiness: false,
      qualifiedBusiness: false,
      priorYearUnallowedLoss: 0,
      disposedOfEntirely: false,
    };
    const property = (key: string, value: unknown) => ({
      ...texas.facts[0]!,
      id: key,
      key,
      value,
      category: "rental",
      sourceNote: "Synthetic rental",
    });
    const facts = [
      ...texas.facts,
      property(makeRentalFactKey("orchard"), rental),
      property(RENTAL_KEYS.realEstateProfessional, false),
      property(RENTAL_KEYS.paymentsRequire1099, false),
    ];
    const run = evaluateVariant({ ...texas, facts }, {}, unanswered);
    expect(run.files("schedule-e")).toBe(true);
    check(run, source);
  });

  it("keeps a prior Form 540 no unless a record or the taxpayer points to California", () => {
    const prior = { [resident]: false, [source]: undefined };
    const settled = evaluateVariant(texas, {}, prior);
    check(settled);
    expect(settled.result.forms.get("form-540nr")?.mustFileDerivation?.rule).toContain(resident);
    check(evaluateVariant(texas, wages, prior), nonresident);
    check(evaluateVariant(texas, {}, { ...prior, [source]: true }), nonresident);
  });
});

describe("a residency correction and a joint return", () => {
  const corrected = { [residency]: "non_resident" };

  it("reopens an old Form 540 yes instead of filing a resident return", () => {
    const run = evaluateVariant(haviarScenario, {}, corrected);
    check(run, source, resident);
    // These four attachments read the old yes directly until it is corrected.
    const attachments = ["form-3814", "schedule-ca", "schedule-p", "schedule-s"];
    expect(california(run)).toEqual(attachments);
    expect(run.files("form-540")).toBeUndefined();

    const noNR = evaluateVariant(haviarScenario, {}, { ...corrected, [nonresident]: false });
    check(noNR, resident);
    expect(california(noNR)).toEqual(attachments);
  });

  it("clears all four attachments after both answers are no", () => {
    const run = evaluateVariant(
      haviarScenario,
      {},
      { ...corrected, [resident]: false, [source]: false },
    );
    check(run);
    expect(california(run)).toEqual([]);
  });

  it("one no covers both spouses", () => {
    const run = evaluateVariant(joint, {}, noSource);
    check(run);
    expect(california(run)).toEqual([]);
    expect(run.value("form-1040.line.24")).toBe(22518);
  });

  it("the spouse's California W-2 reopens 540NR", () => {
    const spouse = californiaWages(joint, "tower-point-harbor", 40000);
    check(evaluateVariant(joint, spouse, noSource), nonresident);
  });
});

describe("the source answer affects only nonresidents", () => {
  it.each([
    { name: "resident", scenario: alexScenario, decisions: {} },
    { name: "part-year", scenario: pritalleScenario, decisions: {} },
    { name: "unknown", scenario: texas, decisions: { ...unanswered, [residency]: undefined } },
  ])("does not change a $name return", ({ scenario, decisions }) => {
    const before = evaluateVariant(scenario, {}, decisions);
    for (const answer of [false, true]) {
      const run = evaluateVariant(scenario, {}, { ...decisions, [source]: answer });
      expect(run.pending).toEqual(before.pending);
      expect(filed(run)).toEqual(filed(before));
      expect(readyToFile(pendingInputs(run.result))).toBe(
        readyToFile(pendingInputs(before.result)),
      );
    }
  });
});
