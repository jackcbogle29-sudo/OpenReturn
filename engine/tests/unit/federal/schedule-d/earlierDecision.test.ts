/* The same return before and after a document arrives. Keep the earlier decisions. */
import { describe, expect, it } from "vitest";
import {
  CAPITAL_LOSS_CARRYOVER_KEYS,
  isTradeFact,
  makeInstallmentSaleFactKey,
  makeK1HoldingFactKey,
  makeLikeKindExchangeFactKey,
  makeSCorporationK1FactKey,
  type K1HoldingFactValue,
  type SCorporationK1FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { evaluateScenario } from "../../../../src/index.js";
import { resolveMustFile } from "../../../../src/resolverInputs.js";
import { decisionRow } from "../../../helpers/fixtureBuilders.js";
import { annouraScenario as base } from "../../../scenarios/synthetic/annoura/index.js";
import { bainScenario } from "../../../scenarios/synthetic/bain/index.js";
import { dobraineScenario } from "../../../scenarios/synthetic/dobraine/index.js";

const scheduleD = "decisions.scope.must_file_schedule_d";
const form8949 = "decisions.scope.must_file_8949";
const sales = "decisions.scope.has_reportable_sales";
const noSale = base.facts.filter((row) => !isTradeFact(row));
const gain = base.facts.map((row) =>
  isTradeFact(row)
    ? { ...row, value: { ...(row.value as object), proceeds: 30000, costBasis: 1000 } }
    : row,
);

function run(facts: TaxFactRow[], answers: Record<string, boolean>) {
  const decisions = base.decisions.filter((row) => row.decisionKey !== sales);
  for (const [key, decision] of Object.entries(answers)) {
    decisions.push(
      decisionRow({
        userId: base.userId,
        taxYear: base.taxYear,
        key,
        decision,
        rationale: "Earlier answer",
      }),
    );
  }
  const { forms } = evaluateScenario({
    filing: { id: "earlier-decision", taxYear: base.taxYear },
    facts,
    decisions,
    authEmail: null,
  });
  const field = (form: string, id: string) =>
    forms.get(form)?.fields.find((row) => row.fieldId === form + "." + id)?.result;
  return {
    field,
    schedule: forms.get("schedule-d")?.mustFile,
    listing: forms.get("form-8949")?.mustFile,
  };
}

describe("a recorded no cannot hide capital items", () => {
  it.each([[], [scheduleD], [form8949], [scheduleD, form8949]].map((keys) => ({ keys })))(
    "reports the sale with no on $keys",
    ({ keys }) => {
      const { field, schedule, listing } = run(gain, {
        [sales]: false,
        ...Object.fromEntries(keys.map((key) => [key, false])),
      });
      expect(schedule).toMatchObject({ ok: true, value: true });
      expect(listing).toMatchObject({ ok: true, value: true });
      expect(field("form-8949", "0.part1.row1_gain_loss")).toMatchObject({
        ok: true,
        value: 29000,
      });
      expect(field("form-1040", "line.7a")).toMatchObject({ ok: true, value: 29000 });
      /*
       * Single, $106,850 taxable less $1,800 qualified dividends: 24% × $105,050
       * − $7,153 + 15% × $1,800 (2025 Form 1040 instructions, pp. 38 and 80).
       */
      expect(field("form-1040", "line.24")).toMatchObject({ ok: true, value: 18329 });
    },
  );

  it("includes a capital loss carried from last year, up to the single filer's limit", () => {
    const loss = {
      ...noSale[0],
      category: "capital_gains",
      key: CAPITAL_LOSS_CARRYOVER_KEYS.shortTerm,
      id: "loss",
      value: 5000,
    };
    const { field, schedule, listing } = run([...noSale, loss], {
      [scheduleD]: false,
      [form8949]: false,
    });
    expect(schedule).toMatchObject({ ok: true, value: true });
    expect(listing).toMatchObject({ ok: true, value: false });
    expect(field("form-1040", "line.7a")).toMatchObject({ ok: true, value: -3000 });
  });

  it("includes the short-term gain from Schedule K-1 on Schedule D line 5", () => {
    const k1: SCorporationK1FactValue = {
      form: "1120-S",
      entityName: "Test S",
      entityEin: "00-0001120",
      finalK1: false,
      amendedK1: false,
      allocationPercent: 10,
      sharesAtStart: 100,
      sharesAtEnd: 100,
      boxes: [{ box: "7", amount: 1200 }],
    };
    const holding: K1HoldingFactValue = {
      owner: "taxpayer",
      materiallyParticipated: true,
      allInvestmentAtRisk: true,
      stockBasisAtStart: 10000,
      stockAcquiredAs: "purchased",
    };
    const { field, schedule } = run(
      [
        ...noSale,
        {
          ...noSale[0],
          category: "k1",
          key: makeSCorporationK1FactKey("test"),
          id: "k1",
          value: k1,
        },
        {
          ...noSale[0],
          category: "k1",
          key: makeK1HoldingFactKey("test"),
          id: "holding",
          value: holding,
        },
      ],
      { [scheduleD]: false },
    );
    expect(schedule).toMatchObject({ ok: true, value: true });
    expect(field("schedule-d", "0.line.5_net_short_term_passthrough")).toMatchObject({
      ok: true,
      value: 1200,
    });
    expect(field("form-1040", "line.7a")).toMatchObject({ ok: true, value: 1200 });
  });

  it.each([true, false])("keeps an explicit %s when no facts call for either form", (answer) => {
    const { schedule, listing } = run(noSale, {
      [scheduleD]: answer,
      [form8949]: answer,
      [sales]: true,
    });
    for (const form of [schedule, listing])
      expect(form).toMatchObject({
        ok: true,
        value: answer,
        rationale: expect.stringContaining("explicit decision"),
      });
  });

  /*
   * Schedule D instructions (2025), p. 1: "To report a gain from Form 2439 or
   * 6252 or Part I of Form 4797". The business gains arrive on 4797 lines 4 and 5.
   */
  it.each([
    // (.6347 × $300,000) + $4,000. $43,983 income tax + $3,306 net investment income tax.
    {
      scenario: bainScenario,
      key: makeInstallmentSaleFactKey("kelly-street-duplex"),
      gain: 194410,
      tax: 47289,
    },
    // $30,000 cash less $4,000 expenses and $18,000 recapture. $12,135 + 15% of $8,000.
    {
      scenario: dobraineScenario,
      key: makeLikeKindExchangeFactKey("quarry-road-site"),
      gain: 8000,
      tax: 13335,
    },
  ])("keeps the business gain via Form 4797 for $scenario.name", ({ scenario, key, gain, tax }) => {
    const { facts, userId, taxYear } = scenario;
    const { forms } = evaluateScenario({
      filing: { id: scenario.name, taxYear },
      facts,
      decisions: [
        ...scenario.decisions,
        ...[scheduleD, form8949].map((key) =>
          decisionRow({ key, userId, taxYear, decision: false, rationale: "Earlier answer" }),
        ),
      ],
      authEmail: null,
    });
    const line = (id: string) =>
      forms.get("form-1040")?.fields.find(({ fieldId }) => fieldId === "form-1040.line." + id)
        ?.result;
    expect(line("7a")).toMatchObject({ ok: true, value: gain });
    expect(line("24")).toMatchObject({ ok: true, value: tax });
    expect(forms.get("schedule-d")?.mustFileDerivation?.triggeredByFactKeys).toContain(key);
    expect(forms.get("form-8949")?.mustFile).toMatchObject({ ok: true, value: false });
  });

  it("honors a positive fact signal even when the form supplies no individual keys", () => {
    expect(
      resolveMustFile(new Map([[scheduleD, false]]), {
        explicitKey: scheduleD,
        factsOverrideNo: true,
        fallbacks: [{ rule: "gain from another form", value: true, triggeredByFactKeys: [] }],
      }).value,
    ).toBe(true);
  });

  it("keeps a no for forms that have not opted in", () => {
    const result = resolveMustFile(new Map([["other", false]]), {
      explicitKey: "other",
      fallbacks: [{ rule: "fact", value: true, triggeredByFactKeys: ["present"] }],
    });
    expect(result.value).toBe(false);
  });
});
