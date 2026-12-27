/*
 * 2025 Form 540NR booklet, lines 81–83: "California income tax withheld",
 * "2025 California Estimated Tax and Other Payments" and withholding on
 * Forms 592-B and 593. These are reasons to check filing, not to assume it.
 */
import { describe, expect, it } from "vitest";
import {
  CA_PAYMENT_KEYS,
  CA_RETURN_AMOUNT_KEYS,
  makeBusinessFactKey,
  makeBusinessPropertySaleFactKey,
  makeDividendFactKey,
  makeFarmFactKey,
  makeFarmRentalFactKey,
  makeGovernmentPaymentsFactKey,
  makeInstallmentSaleFactKey,
  makeLikeKindExchangeFactKey,
  makeW2FactKey,
} from "../../../../../src/facts/index.js";
import { makeResolverInputs } from "../../../../../src/resolverInputs.js";
import { form540NRMustFile } from "../../../../../src/state/ca/540nr/mustFile.js";
import { falendreScenario as texas } from "../../../../scenarios/synthetic/falendre/index.js";
import { haviarScenario } from "../../../../scenarios/synthetic/haviar/index.js";
import { sareneScenario } from "../../../../scenarios/synthetic/sarene/index.js";
import { evaluateVariant } from "./variant.js";

const resident = "decisions.scope.must_file_ca_540";
const nonresident = "decisions.scope.must_file_540nr";
const residency = "decisions.scope.ca_residency";
const fact = (category: string, key: string, value: unknown) => ({ category, key, value });
type Fact = ReturnType<typeof fact>;
const business = (state?: string) =>
  fact("self_employment", makeBusinessFactKey("shop"), {
    name: "California example",
    address: state === undefined ? undefined : { state },
  });
const dividend = (box14: string, box16: number) =>
  fact("investment_income", makeDividendFactKey("fund"), { box14, box16 });
const government = (box10a: string, box11: number) =>
  fact("other", makeGovernmentPaymentsFactKey("agency", "refund"), { box10a, box11 });
const wages = (box15: string, amounts = {}) =>
  fact("wages", makeW2FactKey("shop"), { box15, ...amounts });
const payments = (amount: number) => [
  ...Object.values(CA_PAYMENT_KEYS).map((key) => fact("estimated_payments", key, amount)),
  fact("state_local_tax", CA_RETURN_AMOUNT_KEYS.withholding592B, amount),
  fact("state_local_tax", CA_RETURN_AMOUNT_KEYS.withholding593, amount),
];
function asks(facts: Fact[], oldAnswer?: boolean) {
  const inputs = makeResolverInputs({
    facts,
    decisions: [
      { decisionKey: residency, decision: "non_resident" },
      { decisionKey: resident, decision: oldAnswer },
    ],
  });
  return form540NRMustFile(inputs).value;
}

describe("nonresident with a California record", () => {
  const signals = [
    business(" CA "),
    ...payments(10),
    dividend("CA", 7),
    government("CA", 8),
    wages("CA"),
  ];
  it.each(signals)("checks $key with or without an earlier no to Form 540", (record) => {
    expect.soft(asks([record])).toBeUndefined();
    expect(asks([record], false)).toBeUndefined();
  });
  it("asks once for several records on a Texas return", () => {
    const facts = [
      ...texas.facts,
      ...payments(10).map((record) => ({ ...texas.facts[0]!, ...record, id: record.key })),
    ];
    const run = evaluateVariant({ ...texas, facts }, {}, { [resident]: undefined });
    expect(run.pending).toEqual([nonresident]);
  });
  it.each([sareneScenario, haviarScenario])(
    "checks the Schedule C business of $name",
    (scenario) => {
      const changes = { [residency]: "non_resident", [nonresident]: undefined };
      for (const answer of [undefined, false]) {
        const run = evaluateVariant(scenario, {}, { ...changes, [resident]: answer });
        expect.soft(run.pending).toEqual([nonresident]);
      }
    },
  );
  it("distinguishes a blank W-2 amount from a stated zero", () => {
    expect(asks([wages("CA 123-4567-8", { box16: "", box17: "" })])).toBeUndefined();
    expect(asks([wages("CA", { box16: 0, box17: 0 })])).toBe(false);
  });
  it("ignores zero payments and withholding, and a blank or other state on a slip", () => {
    expect(asks([...payments(0), dividend("CA", 0), government("CA", 0)])).toBe(false);
    for (const state of ["", "  ", "TX"]) {
      expect(
        asks([
          wages(state),
          wages(state, { box16: 50, box17: 7 }),
          dividend(state, 7),
          government(state, 8),
        ]),
      ).toBe(false);
    }
  });
});

describe("property and businesses with no source state", () => {
  const sale = (kind: string) =>
    fact("other", makeBusinessPropertySaleFactKey("orchard"), { kind, description: "Austin, TX" });
  const unknown = [
    business(),
    business(" "),
    fact("self_employment", makeFarmFactKey("orchard"), {}),
    fact("rental", makeFarmRentalFactKey("meadow"), {}),
    fact("capital_gains", makeInstallmentSaleFactKey("lot"), { description: "Fresno, CA" }),
    fact("other", makeLikeKindExchangeFactKey("exchange"), {}),
    sale("land"),
    sale("section_1250"),
    sale("section_1252"),
  ];
  it.each(unknown)("asks once for $key unless already ruled out", (record) => {
    expect.soft(asks([record])).toBeUndefined();
    expect(asks([record], false)).toBe(false);
  });
  it("ignores an out-of-state shop and equipment, even with a place in the description", () => {
    expect(asks([business("TX"), sale("section_1245")])).toBe(false);
  });
});

describe("a Form 540 yes left after a residency correction", () => {
  const changes = { [residency]: "non_resident", [resident]: true };
  it("asks about Form 540NR even without a separate California source", () => {
    expect(asks([], true)).toBeUndefined();
  });
  it("rechecks Haviar's filing", () => {
    const check = evaluateVariant(haviarScenario, {}, changes);
    expect(check.pending).toEqual([nonresident]);
  });
});
