/*
 * A partner's Form 8995 line 1(c) or Form 8995-A line 2 includes their own
 * Schedule SE line 13 share (26 CFR 1.199A-3(b)(1)(vi)).
 */
import { describe, expect, it } from "vitest";
import {
  makeBusinessFactKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeSCorporationK1FactKey,
  makeW2FactKey,
  type BusinessFactValue,
  type K1Box,
  type K1HoldingFactValue,
  type PartnershipK1FactValue,
  type W2FactValue,
} from "../../../../src/facts/index.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { caralineScenario } from "../../../scenarios/synthetic/caraline/index.js";
import { clinicK1 } from "../../../scenarios/synthetic/fera/facts.js";

const { row, evaluate, decisionsWith } = scenarioHarness(caralineScenario, {
  formId: "form-8995",
  linePrefix: "0.line.",
});

const identity = [row("identity", "identity.dob", "04/22/1979")];
const wages = (amount: number) =>
  row("wages", makeW2FactKey("shop"), {
    owner: "taxpayer",
    employerName: "Shop",
    employerEin: "00-0000021",
    box1: amount,
    box2: 0,
    box3: amount,
    box5: amount,
  } satisfies W2FactValue);
const single = [...identity, wages(60_000)];
const shop = (extra: Partial<BusinessFactValue> = {}) =>
  row("self_employment", makeBusinessFactKey("repairs"), {
    owner: "taxpayer",
    activity: "Repairs",
    grossReceipts: 12_000,
    expenses: { supplies: 2_000 },
    sellsGoods: false,
    materiallyParticipated: true,
    specifiedService: false,
    ...extra,
  } satisfies BusinessFactValue);

interface Partner {
  gross?: { B?: number; C?: number };
  limited?: boolean;
  guaranteed?: number;
  spouse?: boolean;
  service?: boolean;
}

function partner(name: string, qbi: number, options: Partner = {}) {
  const { gross, limited, guaranteed, spouse, service } = options;
  const boxes: K1Box[] = [{ box: "1", amount: qbi }];
  if (guaranteed !== undefined) boxes.push({ box: "4a", amount: guaranteed });
  const earnings = limited ? guaranteed : qbi;
  if (earnings !== undefined) boxes.push({ box: "14", code: "A", amount: earnings });
  if (gross?.B !== undefined) boxes.push({ box: "14", code: "B", amount: gross.B });
  if (gross?.C !== undefined) boxes.push({ box: "14", code: "C", amount: gross.C });
  return [
    row("k1", makePartnershipK1FactKey(name), {
      form: "1065",
      entityName: name,
      entityEin: name === "east" ? "00-0000022" : "00-0000023",
      partnerType: limited ? "limited" : "general",
      boxes,
      section199A: {
        qualifiedBusinessIncome: qbi,
        specifiedService: service ?? false,
        w2Wages: service ? 100_000 : 0,
        qualifiedPropertyUbia: 0,
      },
    } satisfies PartnershipK1FactValue),
    row("k1", makeK1HoldingFactKey(name), {
      owner: spouse ? "spouse" : "taxpayer",
      materiallyParticipated: true,
      allInvestmentAtRisk: true,
      partnershipBasisAtStart: 50_000,
    } satisfies K1HoldingFactValue),
  ];
}

describe("the partner's share of deductible self-employment tax", () => {
  it("takes half of $1,978 off $14,000 before the 20% deduction and the tax table", () => {
    const run = evaluate([...single, ...partner("east", 14_000)]);
    expect(run.value("schedule-se", "0.line.13")).toBe(989);
    expect(run.line("1i_c")).toBe(13_011);
    expect(run.value("form-1040", "line.13a")).toBe(2_602);
    expect(run.value("form-1040", "line.24")).toBe(8_921);
  });

  it("still limits the deduction to zero without wages below the standard deduction", () => {
    const run = evaluate([...identity, ...partner("east", 14_000)]);
    expect(run.value("form-1040", "line.13a")).toBe(0);
  });

  it("assigns all of line 13 to a sole partnership, even without gross income printed", () => {
    const run = evaluate([...single, ...partner("east", 100_000)]);
    expect(run.value("schedule-se", "0.line.13")).toBe(7_065);
    expect(run.line("1i_c")).toBe(92_935);
    expect(run.value("form-1040", "line.13a")).toBe(18_587);
  });

  it("splits $7,065 by gross income, 90:10, before rounding each row", () => {
    const run = evaluate([
      ...single,
      ...partner("east", 50_000, { gross: { C: 90_000 } }),
      ...partner("west", 50_000, { gross: { C: 10_000 } }),
    ]);
    expect(run.line("1i_c")).toBe(43_642);
    expect(run.line("1ii_c")).toBe(49_294);
    expect(run.value("form-1040", "line.13a")).toBe(18_587);
  });

  it("uses line 2 when both gross amounts are zero on a profitable K-1", () => {
    const run = evaluate([...single, ...partner("east", 50_000, { gross: { B: 0, C: 0 } })]);
    expect(run.files("schedule-se")).toBe(true);
    expect(run.value("schedule-se", "0.line.2")).toBe(50_000);
    // Half of $7,065 rounds to $3,533. The tax table gives $12,828 at $81,424.
    expect(run.value("form-1040", "line.13a")).toBe(9_293);
    expect(run.value("form-1040", "line.24")).toBe(19_893);
  });

  it("settles a lone loss with both gross amounts zero without filing Schedule SE", () => {
    const run = evaluate([...single, ...partner("west", -4_000, { gross: { B: 0, C: 0 } })]);
    expect(run.files("schedule-se")).toBe(false);
    expect(run.line("16")).toBe(4_000);
    expect(run.value("form-1040", "line.13a")).toBe(0);
    expect(run.value("form-1040", "line.24")).toBe(4_595);
  });

  it.each([{ B: 0 }, { C: 0 }, { B: 0, C: 0 }])(
    "assigns none of line 13 to a K-1 printing zero gross income %o",
    (gross) => {
      const run = evaluate([
        ...single,
        ...partner("east", 50_000, { gross: { C: 90_000 } }),
        ...partner("west", -4_000, { gross }),
      ]);
      const farm = gross.C === undefined;
      expect(run.value("schedule-se", "0.line.1a")).toBe(farm ? -4_000 : undefined);
      expect(run.value("schedule-se", "0.line.2")).toBe(farm ? 50_000 : 46_000);
      // $46,000 × 92.35% = $42,481. Half of ($5,268 + $1,232) is $3,250.
      expect(run.value("schedule-se", "0.line.13")).toBe(3_250);
      expect(run.line("1i_c")).toBe(46_750);
      expect(run.line("1ii_c")).toBe(-4_000);
      expect(run.value("form-1040", "line.13a")).toBe(8_550);
      // Tax table at $78,450 plus $6,500 of self-employment tax.
      expect(run.value("form-1040", "line.24")).toBe(18_679);
    },
  );

  it.each([-4_000, 50_000])("names the gap if one K-1 with code A of %i omits B and C", (net) => {
    const run = evaluate([
      ...single,
      ...partner("east", 50_000, { gross: { C: 90_000 } }),
      ...partner("west", net),
    ]);
    expect(run.field("form-8995", "0.line.2")).toMatchObject({
      unsupported: true,
      reason: expect.stringContaining("box 14 code B or C"),
    });
    expect(run.value("form-1040", "line.13a")).toBeUndefined();
    expect(run.value("form-1040", "line.24")).toBeUndefined();
  });

  it("reports why line 13 cannot be split when two partnerships omit gross income", () => {
    const run = evaluate([...single, ...partner("east", 50_000), ...partner("west", 50_000)]);
    expect(run.field("form-8995", "0.line.2")).toMatchObject({
      unsupported: true,
      reason: expect.stringContaining("box 14 code B or C"),
    });
    expect(run.value("form-1040", "line.13a")).toBeUndefined();
  });

  it("splits $7,772 between Schedule C and the partnership in the ratio 12:240", () => {
    const run = evaluate([
      ...single,
      shop(),
      ...partner("east", 100_000, { gross: { C: 240_000 } }),
    ]);
    expect(run.line("1i_c")).toBe(9_630);
    expect(run.line("1ii_c")).toBe(92_598);
    expect(run.value("form-1040", "line.13a")).toBe(20_446);
  });

  it("uses each spouse's own line 13 on a joint return, $707 and $989", () => {
    const run = evaluate(
      [
        ...single,
        row("identity", "identity.spouse.dob", "03/12/1979"),
        shop(),
        ...partner("east", 14_000, { spouse: true }),
      ],
      decisionsWith("decisions.scope.filing_status", "married_filing_jointly"),
    );
    expect(run.value("schedule-1", "1.line.15")).toBe(1_696);
    expect(run.line("1i_c")).toBe(9_293);
    expect(run.line("1ii_c")).toBe(13_011);
    expect(run.value("form-1040", "line.13a")).toBe(4_461);
  });

  it("reduces service income before applying the 51.746% Schedule A percentage", () => {
    const run = evaluate([
      ...identity,
      wages(150_000),
      ...partner("east", 90_000, { service: true }),
    ]);
    expect(run.value("form-8995-a-schedule-a", "0.line.2_qualified_business_income_col_a")).toBe(
      87_177,
    );
    expect(run.value("form-1040", "line.13a")).toBe(9_022);
  });
});

describe("guaranteed payments for services (qbi-3)", () => {
  it("subtracts $565 of tax without adding the $8,000 payment to QBI", () => {
    const run = evaluate([
      ...single,
      ...partner("east", 12_000, { limited: true, guaranteed: 8_000 }),
    ]);
    expect(run.line("1i_c")).toBe(11_435);
    expect(run.value("form-1040", "line.13a")).toBe(2_287);
    // At $61,398 taxable the table gives $8,417. A $2,400 deduction would give $8,395.
    expect(run.value("form-1040", "line.24")).toBe(9_547);
  });

  it("caps either reading at 20% of $3,685 without wages", () => {
    const run = evaluate([
      ...identity,
      ...partner("east", 12_000, { limited: true, guaranteed: 8_000 }),
    ]);
    expect(run.value("form-1040", "line.13a")).toBe(737);
    expect(run.value("form-1040", "line.24")).toBe(1_424);
  });

  const largePayment = partner("east", 5_000, { limited: true, guaranteed: 150_000 });

  it("carries the loss when the $10,597 deduction exceeds the statement's $5,000", () => {
    const run = evaluate([...identity, ...largePayment]);
    expect(run.value("schedule-se", "0.line.13")).toBe(10_597);
    expect(run.line("1i_c")).toBe(-5_597);
    expect(run.line("16")).toBe(5_597);
    expect(run.value("form-1040", "line.13a")).toBe(0);
    // $128,653 × 24% less $7,153, plus $21,194. A $1,000 deduction would save $240.
    expect(run.value("form-1040", "line.24")).toBe(44_918);
  });

  it("with $60,000 of wages the Social Security ceiling limits the loss to $4,207", () => {
    const run = evaluate([...single, ...largePayment]);
    expect(run.value("schedule-se", "0.line.13")).toBe(9_207);
    expect(run.value("form-8995-a-schedule-c", "0.line.6_net_loss_carryforward")).toBe(4_207);
  });
});

describe("no self-employment tax to subtract", () => {
  it("leaves a limited partner with no code A alone", () => {
    const run = evaluate([...single, ...partner("east", 12_000, { limited: true })]);
    expect(run.files("schedule-se")).toBe(false);
    expect(run.value("form-1040", "line.13a")).toBe(2_400);
  });

  it("keeps an allowed loss with no Schedule SE", () => {
    const run = evaluate([...single, ...partner("east", -4_000)]);
    expect(run.files("schedule-se")).toBe(false);
    expect(run.line("1i_c")).toBe(-4_000);
    expect(run.line("16")).toBe(4_000);
  });

  it("needs no gross-income split for two losses when there is no SE tax", () => {
    const run = evaluate([...single, ...partner("east", -4_000), ...partner("west", -2_000)]);
    expect(run.files("schedule-se")).toBe(false);
    expect(run.line("16")).toBe(6_000);
  });

  it("settles K-1s without SE earnings even while another activity leaves Schedule SE open", () => {
    const run = evaluate([
      ...single,
      shop({ qualifiedBusiness: false, sellsGoods: undefined }),
      ...partner("east", 12_000, { limited: true }),
      row("k1", makeSCorporationK1FactKey("clinic"), clinicK1),
      row("k1", makeK1HoldingFactKey("clinic"), {
        materiallyParticipated: true,
        allInvestmentAtRisk: true,
        stockBasisAtStart: 50_000,
        stockAcquiredAs: "purchased",
      } satisfies K1HoldingFactValue),
    ]);
    expect(run.files("schedule-se")).toBeUndefined();
    expect(run.line("1i_c")).toBe(12_000);
    expect(run.line("1ii_c")).toBe(38_400);
  });
});
