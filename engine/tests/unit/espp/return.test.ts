/*
 * Plan shares on a whole return: `leilwin` with one fact changed. Line 8k, the
 * lines after it and Form 8949 show the amount, wait with a key to ask, or name
 * the gap; Form 8960's Who Must File counts the income.
 */

import { describe, expect, it } from "vitest";
import { bindEsppIncome } from "../../../src/espp/w2Answer.js";
import {
  correctBasisKeyOf,
  makeEsppIncomeInW2FactKey,
  makeEsppSalesFactKey,
  makeOtherSharesFactKey,
  makeW2FactKey,
  OTHER_INCOME_KEYS,
  type W2FactValue,
} from "../../../src/facts/index.js";
import type { TaxFactRow } from "../../../src/facts/rows.js";
import { evaluateScenario, pendingInputs } from "../../../src/index.js";
import { leilwinScenario as base } from "../../scenarios/synthetic/leilwin/index.js";

const keyWith = (part: string) => base.facts.find((fact) => fact.key.includes(part))!.key;
const IN_W2 = makeEsppIncomeInW2FactKey("brightwater-instruments");
const MARCH = keyWith("trades.bwtr-2025-03-14");
const SEPTEMBER = keyWith("trades.bwtr-2025-09-15");
const JUNE_2023 = makeEsppSalesFactKey(keyWith("espp_purchase.2023-06-30"));
const W2 = base.facts.find((fact) => fact.category === "wages")!;

const LINE_8K = "schedule-1.0.line.8k";
const LINE_10 = "schedule-1.0.line.10";
const AGI = "form-1040.line.11a";

/* The facts with some replaced, dropped (undefined) or added in the "other" category. */
function evaluate(changes: Record<string, unknown> = {}) {
  const kept = base.facts
    .filter((fact) => !(fact.key in changes) || changes[fact.key] !== undefined)
    .map((fact) => (fact.key in changes ? { ...fact, value: changes[fact.key] } : fact));
  const known = new Set(base.facts.map((fact) => fact.key));
  const added = Object.entries(changes)
    .filter(([key]) => !known.has(key))
    .map(([key, value]): TaxFactRow => {
      const sale = key.startsWith("account.") && typeof value === "object" && value !== null;
      const added = /^(other_income|employer)\./.test(key) ? "other" : "capital_gains";
      const category = sale ? "investment_income" : added;
      return { ...base.facts[0]!, id: `f-${key}`, category, key, value };
    });
  /* The W-2 answer in these cases is for the documents as changed above. */
  const facts = [...kept, ...added];
  const answer = typeof changes[IN_W2] === "number" ? changes[IN_W2] : 5800;
  return onReturn(
    facts.map((fact) =>
      fact.key === IN_W2 ? { ...fact, value: bindEsppIncome(facts, IN_W2, answer) } : fact,
    ),
  );
}

function onReturn(facts: TaxFactRow[]) {
  const scenario = evaluateScenario({
    filing: { id: "espp-return-test", taxYear: base.taxYear },
    facts,
    decisions: base.decisions,
    authEmail: null,
  });
  const files = (formId: string) => {
    const mustFile = scenario.forms.get(formId)!.mustFile;
    return mustFile.ok && mustFile.value;
  };
  const result = (fieldId: string) =>
    [...scenario.forms.values()]
      .flatMap((form) => form.fields)
      .find((field) => field.fieldId === fieldId)!.result;
  const line = (fieldId: string) => {
    const found = result(fieldId);
    if (found.ok) return found.value;
    return found.unsupported ? `gap: ${found.reason}` : undefined;
  };
  return { files, line, pending: pendingInputs(scenario).pendingFacts };
}

const sale = (key: string) =>
  base.facts.find((fact) => fact.key === key)!.value as Record<string, unknown>;

describe("Schedule 1 line 8k", () => {
  it("holds the income no W-2 has, on top of a stated amount", () => {
    expect(evaluate().line(LINE_8K)).toBe(2250);
    const stated = evaluate({ [OTHER_INCOME_KEYS.stockOptions]: 100 });
    expect(stated.line(LINE_8K)).toBe(2350);
  });

  it("files no Schedule 1 when the W-2 holds it all", () => {
    expect(evaluate({ [IN_W2]: 8050 }).files("schedule-1")).toBe(false);
  });

  it("waits with the lines after it, and names the W-2 question", () => {
    const run = evaluate({ [IN_W2]: undefined });
    expect(run.pending).toEqual([IN_W2]);
    expect(run.files("schedule-1")).toBe(true);
    expect([LINE_8K, "schedule-1.0.line.9", LINE_10, AGI].map(run.line)).toEqual(
      Array(4).fill(undefined),
    );
  });

  it("is a gap that names both amounts when the W-2 holds more, and the W-2 is asked again", () => {
    const run = evaluate({ [IN_W2]: 9000 });
    expect(run.pending).toEqual([IN_W2]);
    expect(String(run.line(LINE_8K))).toMatch(/^gap: .*\$9,000 .*\$8,050/);
    expect([LINE_10, AGI].map(run.line)).toEqual([undefined, undefined]);
  });

  it("is a gap for shares given away, and no line after it prints an amount", () => {
    const run = evaluate({ [JUNE_2023]: { sales: [], otherDisposition: true } });
    /* The September sale has no form then: the answer does not fit. */
    expect(run.pending).toEqual([JUNE_2023]);
    const sales = [{ tradeKey: SEPTEMBER, shares: 300 }];
    const given = evaluate({ [JUNE_2023]: { sales, otherDisposition: true } });
    expect(given.pending).toEqual([]);
    expect(String(given.line(LINE_8K))).toContain("given away");
    expect(given.line(LINE_10)).toBeUndefined();
    expect(given.line(AGI)).toBeUndefined();
  });

  it("asks what happened to the shares with no sale on the return", () => {
    const run = evaluate({
      [MARCH]: undefined,
      [SEPTEMBER]: undefined,
      ...Object.fromEntries(
        base.facts
          .filter((fact) => fact.key.startsWith("espp."))
          .map((fact) => [fact.key, undefined]),
      ),
      [makeOtherSharesFactKey(MARCH)]: undefined,
    });
    expect(run.pending).toHaveLength(3);
    expect(run.pending).toContain(JUNE_2023);
  });
});

describe("the W-2s behind the confirmed plan income", () => {
  const original = W2.value as W2FactValue;
  const other = (changes: Partial<W2FactValue> = {}) => ({
    ...W2,
    id: "f-payroll",
    key: makeW2FactKey("payroll"),
    value: { ...original, employerName: "Payroll", employerEin: "00-0000002", ...changes },
  });
  const rest = base.facts.filter(({ key }) => key !== W2.key && key !== IN_W2);
  const answer = base.facts.find(({ key }) => key === IN_W2)!;
  /* Bind once, before changing the W-2s. The same answer then goes back through the return. */
  function confirmed(wages: TaxFactRow[], amount = 5800) {
    const value = bindEsppIncome([...rest, ...wages], IN_W2, amount);
    return (...current: TaxFactRow[]) => onReturn([...rest, ...current, { ...answer, value }]);
  }

  it("asks again after payroll takes the $5,800 out, then counts it once", () => {
    const paid = other();
    const corrected = other({ box1: 180000 });
    const before = confirmed([paid]);
    const tax = "form-1040.line.24";
    expect(before(paid).line(tax)).toBe(35194);
    const waits = before(corrected);
    expect(waits.pending).toEqual([IN_W2]);
    expect(waits.line(LINE_8K)).toBeUndefined();
    expect(waits.line(tax)).toBeUndefined();
    const after = confirmed([corrected], 0)(corrected);
    expect(after.pending).toEqual([]);
    expect(after.line(LINE_8K)).toBe(8050);
    expect(after.line("form-1040.line.7a")).toBe(6630);
    expect(after.line(tax)).toBe(35194);
  });

  it("counts all W-2s when none match, including a late arrival and a withdrawal", () => {
    const first = {
      ...W2,
      key: makeW2FactKey("subsidiary"),
      value: {
        ...original,
        employerName: "Subsidiary",
        employerEin: "00-0000003",
      },
    };
    expect.soft(confirmed([], 0)(first).pending).toContain(IN_W2);
    expect.soft(confirmed([first])(first, other()).pending).toContain(IN_W2);
    const both = confirmed([first, other()]);
    expect.soft(both(first).pending).toContain(IN_W2);
    expect.soft(both(other()).pending).toContain(IN_W2);
    expect.soft(both(other({ box2: 100 }), first).pending).not.toContain(IN_W2);
  });

  it.each([
    ["number", other({ employerEin: "000000421" })],
    ["name despite a different number", other({ employerName: original.employerName })],
    [
      "name in capitals",
      other({ employerName: original.employerName.toUpperCase(), employerEin: "" }),
    ],
  ] as const)("counts a second match by %s even with an exact key", (_, second) => {
    const both = confirmed([W2, second]);
    expect.soft(both(second, W2).pending).not.toContain(IN_W2);
    expect.soft(both(W2, other({ ...second.value, box1: 180000 })).pending).toContain(IN_W2);
    expect.soft(both(W2).pending).toContain(IN_W2);
    expect.soft(confirmed([W2])(W2, second).pending).toContain(IN_W2);
  });

  it("asks again for an older empty list, even if the payroll W-2 was withdrawn", () => {
    const { sources } = bindEsppIncome(rest, IN_W2, 5800);
    const value = { amount: 5800, sources: { lots: sources.lots, wages: [] } };
    const old = [...rest, { ...answer, value }];
    expect.soft(onReturn([...old, other()]).pending).toContain(IN_W2);
    expect.soft(onReturn(old).pending).toContain(IN_W2);
    expect(confirmed([], 0)().pending).not.toContain(IN_W2);
  });

  it("leaves a confirmed match alone for another employer or a change in withholding", () => {
    const before = confirmed([W2]);
    expect(before(W2, other()).pending).not.toContain(IN_W2);
    expect(before({ ...W2, value: { ...original, box2: 100 } }).pending).not.toContain(IN_W2);
  });
});

describe("Form 8949", () => {
  const ROW = "form-8949.0.part1.row1_";
  const LONG_ROW = "form-8949.1.part2.row1_";

  it("a wash sale of every share: no part of the loss counts", () => {
    const run = evaluate({ [makeOtherSharesFactKey(MARCH)]: 200 });
    expect(run.pending).toEqual([]);
    /* 14,800 − 10,200 − 5,800 of basis + 1,200 of loss = 0. */
    expect(run.line(`${ROW}adjustment_code`)).toBe("BW");
    expect(run.line(`${ROW}adjustment_amount`)).toBe(-4600);
    expect(run.line(`${ROW}gain_loss`)).toBe(0);
    expect(run.line(AGI)).toBe(Number(evaluate().line(AGI)) + 1200);
  });

  it("a wash sale of some shares leaves out the loss of as many", () => {
    const run = evaluate({ [makeOtherSharesFactKey(MARCH)]: 150 });
    expect(run.pending).toEqual([]);
    /* 150 of 200 shares: $900 of the $1,200 loss. 14,800 − 10,200 − 5,800 + 900 = −300. */
    expect(run.line(`${ROW}adjustment_code`)).toBe("BW");
    expect(run.line(`${ROW}adjustment_amount`)).toBe(-4900);
    expect(run.line(`${ROW}gain_loss`)).toBe(-300);
    expect(run.line(AGI)).toBe(Number(evaluate().line(AGI)) + 900);
  });

  it("does not total just the long sale while the short sale's wash answer is missing", () => {
    const key = makeOtherSharesFactKey(MARCH);
    const waits = evaluate({ [key]: undefined });
    expect(waits.pending).toEqual([key]);
    expect(waits.line(`${ROW}gain_loss`)).toBeUndefined();
    expect(waits.line("schedule-d.1.line.16_combined_gain_loss")).toBeUndefined();
    expect(waits.line("form-1040.line.7a")).toBeUndefined();
    expect(waits.line(AGI)).toBeUndefined();
  });

  it("waits for a missing share count instead of calling a partial wash sale unsupported", () => {
    const inputs = {
      [MARCH]: { ...sale(MARCH), quantity: undefined },
      [makeOtherSharesFactKey(MARCH)]: 150,
    };
    const quantity = `${MARCH}.quantity`;
    const waits = evaluate(inputs);
    expect(waits.pending).toEqual([quantity]);
    expect(waits.line(`${ROW}gain_loss`)).toBeUndefined();
    expect(waits.line(AGI)).toBeUndefined();
    const complete = evaluate({ ...inputs, [quantity]: 200 });
    expect(complete.pending).toEqual([]);
    expect(complete.line(`${ROW}gain_loss`)).toBe(-300);
  });

  it("a wash sale the engine cannot figure is a gap on the row and in the capital gain", () => {
    const run = evaluate({
      [MARCH]: { ...sale(MARCH), dateAcquired: "VARIOUS" },
      [makeOtherSharesFactKey(MARCH)]: 150,
    });
    expect(run.pending).toEqual([]);
    expect(String(run.line(`${ROW}gain_loss`))).toContain("within 30 days");
    expect(run.line(AGI)).toBeUndefined();
    /* The other sale is figured. */
    expect(run.line(`${LONG_ROW}gain_loss`)).toBe(7830);
  });

  it("other shares fewer than a Form 3922 on file shows are asked again", () => {
    /* 150 shares bought June 30, 2025; the sale moved to 30 days before, and to 31. */
    const answered = (dateSold: string, otherShares: number, more = {}) =>
      evaluate({
        [MARCH]: { ...sale(MARCH), dateSold },
        [makeOtherSharesFactKey(MARCH)]: otherShares,
        ...more,
      });
    expect(answered("05/31/25", 0).pending).toEqual([makeOtherSharesFactKey(MARCH)]);
    expect(answered("05/31/25", 149).pending).toEqual([makeOtherSharesFactKey(MARCH)]);
    expect(answered("05/30/25", 0).pending).toEqual([]);
    const partial = answered("05/31/25", 150);
    expect(partial.pending).toEqual([]);
    expect(partial.line(`${ROW}gain_loss`)).toBe(-300);
    expect(answered("05/31/25", 350).line(`${ROW}gain_loss`)).toBe(0);
  });

  it("one purchase on file twice, the first with a wrong grant date: a null takes it back", () => {
    /* All 200 shares sold ten days after the purchase; the first form's shares would count as others. */
    const FORM = keyWith("espp_purchase.2024-12-31");
    const wrongDate = FORM.replace("granted-2024-07-01", "granted-2024-07-07");
    const form = base.facts.find((fact) => fact.key === FORM)!.value as object;
    const twice = (first: unknown) =>
      evaluate({
        [MARCH]: { ...sale(MARCH), dateSold: "01/10/25" },
        [wrongDate]: first,
        [makeEsppSalesFactKey(wrongDate)]: { sales: [], otherDisposition: false },
      });
    const both = twice({ ...form, box1: "07/07/2024" });
    expect(both.pending).toEqual([makeOtherSharesFactKey(MARCH)]);
    const takenBack = twice(null);
    expect(takenBack.pending).toEqual([]);
    expect(takenBack.line(`${ROW}gain_loss`)).toBe(-1200);
    expect(takenBack.line(AGI)).toBe(evaluate().line(AGI));
  });

  it("vested stock of the company is asked again too, and another company's is not", () => {
    const VESTED = MARCH.replace("bwtr-2025-03-14", "vested");
    const vested = (description: string) =>
      evaluate({
        [VESTED]: {
          ...sale(MARCH),
          tradeId: "vested",
          description,
          symbol: undefined,
          cusip: undefined,
          dateAcquired: "06/15/25",
          dateSold: "06/15/25",
          costBasis: 0,
        },
        [correctBasisKeyOf(VESTED)]: 14900,
        [makeOtherSharesFactKey(VESTED)]: 0,
      }).pending;
    expect(vested("BRIGHTWATER INSTRUMENTS INC COM")).toEqual([makeOtherSharesFactKey(VESTED)]);
    expect(vested("TIDEWATER INC")).toEqual([]);
  });

  it("a box 1e that the form does not explain waits for a stated basis", () => {
    const shown = { [SEPTEMBER]: { ...sale(SEPTEMBER), costBasis: 9000 } };
    const waits = evaluate(shown);
    expect(waits.pending).toEqual([correctBasisKeyOf(SEPTEMBER)]);
    expect(waits.line(`${LONG_ROW}gain_loss`)).toBeUndefined();
    const stated = evaluate({ ...shown, [correctBasisKeyOf(SEPTEMBER)]: 13470 });
    expect(stated.pending).toEqual([]);
    expect(stated.line(`${LONG_ROW}adjustment_amount`)).toBe(-4470);
    expect(stated.line(`${LONG_ROW}gain_loss`)).toBe(7830);
  });

  it("asks again for a correct basis no sale can read, also with no sale on file", () => {
    const mistyped = correctBasisKeyOf(`${MARCH}-2`);
    expect(evaluate({ [mistyped]: 16000 }).pending).toEqual([mistyped]);
    expect(evaluate({ [mistyped]: null }).pending).toEqual([]);
    const noPlan = Object.fromEntries(
      base.facts
        .filter((fact) => /espp|trades/.test(fact.key))
        .map((fact) => [fact.key, undefined]),
    );
    expect(evaluate({ ...noPlan, [mistyped]: 16000 }).pending).toEqual([mistyped]);
  });

  it("the form's basis wins over a stated one that disagrees", () => {
    const run = evaluate({ [correctBasisKeyOf(SEPTEMBER)]: 11220 });
    expect(run.line(`${LONG_ROW}gain_loss`)).toBe(7830);
  });

  it("a plan sale with a wash sale loss of its own is a gap", () => {
    const washSale = { proceeds: 10000, adjustmentCode: "W", adjustmentAmount: 200 };
    const run = evaluate({ [MARCH]: { ...sale(MARCH), ...washSale } });
    expect(String(run.line(`${ROW}adjustment_amount`))).toContain("code B");
  });
});

describe("Form 8960", () => {
  const withWages = (box1: number, inW2: number) =>
    evaluate({ [W2.key]: { ...(W2.value as W2FactValue), box1 }, [IN_W2]: inW2 });

  it("files when the plan income takes modified AGI over $200,000", () => {
    /* 192,000 + 6,630 of gain is 198,630; the $2,250 of line 8k makes 200,880. */
    expect(withWages(192000, 5800).files("form-8960")).toBe(true);
    expect(withWages(192000, 8050).files("form-8960")).toBe(false);
  });
});
