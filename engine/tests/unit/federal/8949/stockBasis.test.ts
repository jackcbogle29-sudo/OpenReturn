/*
 * One sale in place of Merise's two, with the same proceeds and wages.
 * For a short-term gain see Merise's hand check. Long-term: ordinary tax
 * $55,863 on $246,250, plus 15% of the gain, $558 Medicare and 3.8% NIIT.
 */
import { describe, expect, it } from "vitest";
import type { Form8949Box, TradeFactValue } from "../../../../src/facts/index.js";
import { evaluateScenario, pendingInputs, readyToFile } from "../../../../src/index.js";
import { meriseScenario } from "../../../scenarios/synthetic/merise/index.js";

const base = meriseScenario;
const lot = base.facts.find((fact) => fact.category === "investment_income")!;
const basis = base.facts.find((fact) => fact.category === "capital_gains")!;
const otherFacts = base.facts.filter((fact) => !fact.key.startsWith("account."));
const decision = base.decisions.find((row) => row.decisionKey.endsWith(".form_8949_box"))!;
const others = base.decisions.filter((row) => !row.decisionKey.endsWith(".form_8949_box"));

function sale(box: Form8949Box, answer?: unknown, changes?: Partial<TradeFactValue>) {
  const long = box.startsWith("partII.");
  const value = {
    ...(lot.value as TradeFactValue),
    dateAcquired: long ? "03/14/23" : "03/14/25",
    proceeds: 21000,
    ...changes,
  };
  const result = evaluateScenario({
    filing: { id: "stock-basis", taxYear: base.taxYear },
    facts: [
      ...otherFacts,
      { ...lot, value },
      ...(answer === undefined ? [] : [{ ...basis, value: answer }]),
    ],
    decisions: [...others, { ...decision, decision: box }],
    authEmail: null,
  });
  const field = (form: string, id: string) =>
    result.forms.get(form)?.fields.find((each) => each.fieldId === form + "." + id)?.result;
  const row = (key: string) => field("form-8949", (long ? "1.part2.row1_" : "0.part1.row1_") + key);
  const column = (key: string) => {
    const cell = row(key);
    return cell?.ok ? cell.value : undefined;
  };
  return { row, column, tax: field("form-1040", "line.24"), pending: pendingInputs(result) };
}

describe("Form 1099-B stock with $0 in box 1e", () => {
  it.each([undefined, null, "20000", -1, Infinity, NaN])(
    "waits for a valid basis with %s",
    (answer) => {
      const { pending, column } = sale("partI.boxA", answer);
      expect(pending.pendingFacts).toEqual([basis.key]);
      expect(column("gain_loss")).toBeUndefined();
    },
  );

  it.each([
    ["partI.boxA", 0, -20000, 56779],
    ["partI.boxB", 20000, 0, 56779],
    ["partII.boxD", 0, -20000, 56609],
    ["partII.boxE", 20000, 0, 56609],
  ] as const)("corrects %s per the 8949 column (g) worksheet", (box, cost, amount, total) => {
    const { pending, column, tax } = sale(box, 20000);
    expect(readyToFile(pending)).toBe(true);
    expect(column("cost_basis")).toBe(cost);
    expect(column("adjustment_code")).toBe("B");
    expect(column("adjustment_amount")).toBe(amount);
    expect(column("gain_loss")).toBe(1000);
    expect(tax).toMatchObject({ ok: true, value: total });
  });

  it.each([
    ["partI.boxA", 64441],
    ["partII.boxD", 60369],
  ] as const)("keeps a confirmed zero without a correction on %s", (box, total) => {
    const { pending, column, tax } = sale(box, 0);
    expect(readyToFile(pending)).toBe(true);
    expect(column("cost_basis")).toBe(0);
    expect(column("adjustment_code")).toBeUndefined();
    expect(column("adjustment_amount")).toBeUndefined();
    expect(tax).toMatchObject({ ok: true, value: total });
  });

  it("a corrected positive box 1e replaces any earlier answer", () => {
    const { pending, column, tax } = sale("partI.boxA", 17000, { costBasis: 20000 });
    expect(readyToFile(pending)).toBe(true);
    expect(column("cost_basis")).toBe(20000);
    expect(column("adjustment_code")).toBeUndefined();
    expect(tax).toMatchObject({ ok: true, value: 56779 });
  });

  it.each(["E", "W"])("a correction alongside code %s explains both gaps", (adjustmentCode) => {
    const { row, pending } = sale("partI.boxA", 20000, { adjustmentCode, adjustmentAmount: 30 });
    expect(readyToFile(pending)).toBe(false);
    for (const key of ["adjustment_code", "adjustment_amount"]) {
      expect(row(key)).toMatchObject({
        ok: false,
        unsupported: true,
        reason: expect.stringMatching(/basis/i),
      });
    }
  });
});
