/*
 * FTB 3526 on a whole return (law audit 3526-F3 to F9). The base is tcb-ca-005:
 * a California itemizer with $330 of interest, $4,870 of dividends, a $37,109
 * long-term gain, $1,250 of investment interest paid and a $650 carryover.
 * Sources: ca-3526-inst-2025 (lines 1, 4a to 5, 9 and 10), ca-rtc-2025 section
 * 17024.5(e) (the federal election), irs-4952-form-2025::sec::line-4g::b03.
 */

import { describe, expect, it } from "vitest";
import {
  CAPITAL_LOSS_CARRYOVER_KEYS,
  CA_CAPITAL_LOSS_CARRYOVER_KEY,
  CA_MISC_DEDUCTION_KEYS,
  INVESTMENT_INTEREST_KEYS,
  OID_AS_PRINTED_KEY,
  caScheduleCaAdditionKey,
  californiaBasisKeyOf,
  makeK1HoldingFactKey,
  makeOidFactKey,
  makePartnershipK1FactKey,
  makeRentalFactKey,
  makeTrustK1FactKey,
  type OidBoxes,
} from "../../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../../src/facts/rows.js";
import { OID_PREMIUM_GAP } from "../../../../../src/incomeForForms.js";
import { evaluateScenario, pendingInputs } from "../../../../../src/index.js";
import { tcbCa005Scenario as base } from "../../../../scenarios/tcb-ca-005/index.js";

const categoryOf = (key: string) => {
  if (key.startsWith("rental.")) return "rental";
  if (key.startsWith("k1.")) return "k1";
  if (key.startsWith("ca_540.")) return "state_local_tax";
  if (key.startsWith("misc_deductions.")) return "other";
  return key.startsWith("capital_gains.") ? "capital_gains" : "investment_income";
};

/* The base return with each fact for a key replaced (undefined drops it) or added. */
function evaluate(changes: Record<string, unknown> = {}, decided: Record<string, unknown> = {}) {
  const template = base.facts[0]!;
  const kept = base.facts.filter((fact) => !(fact.key in changes));
  const added: TaxFactRow[] = Object.entries(changes)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => ({
      ...template,
      id: `f-${key}`,
      key,
      category: base.facts.find((fact) => fact.key === key)?.category ?? categoryOf(key),
      value,
    }));
  const result = evaluateScenario({
    filing: { id: "form-3526-test", taxYear: base.taxYear },
    facts: [...kept, ...added],
    decisions: base.decisions.map((row) =>
      row.decisionKey in decided ? { ...row, decision: decided[row.decisionKey] } : row,
    ),
    authEmail: null,
  });
  const field = (id: string) => {
    const [formId] = id.split(".");
    return result.forms.get(formId!)?.fields.find((each) => each.fieldId === id)?.result;
  };
  const value = (id: string) => {
    const each = field(id);
    return each?.ok ? each.value : undefined;
  };
  const gap = (id: string) => {
    const each = field(id) as { ok: boolean; unsupported?: boolean; reason?: string } | undefined;
    return each?.unsupported === true ? each.reason : undefined;
  };
  return { value, gap, pending: pendingInputs(result) };
}

const line = (id: string) => `form-3526.0.line.${id}`;
const KEYS = INVESTMENT_INTEREST_KEYS;
const NO_CA_ELECTION = { [KEYS.caElectedNetCapitalGain]: undefined };

describe("the base return (tcb-ca-005)", () => {
  it("keeps the key's FTB 3526: the separate California election of none leaves line 4e blank", () => {
    const run = evaluate();
    expect(run.value(line("4a_gross_investment_income"))).toBe(5200);
    expect(run.value(line("4e_elected_net_capital_gain"))).toBeUndefined();
    expect(run.value(line("6_net_investment_income"))).toBe(5200);
    expect(run.value(line("8_investment_interest_deduction"))).toBe(1900);
    expect(run.value(line("10_california_adjustment"))).toBe(0);
  });
});

describe("3526-F3: line 4e takes the federal election when no California election is stated", () => {
  it("elects the net capital gain part of Form 4952 line 4g", () => {
    // Form 4952: line 4g $1,570, line 4e $37,109, so all $1,570 is net capital gain.
    const run = evaluate({ ...NO_CA_ELECTION, [KEYS.expensePaid]: 6000 });
    expect(run.value(line("4e_elected_net_capital_gain"))).toBe(1570);
    expect(run.value(line("4f_investment_income"))).toBe(6770);
    expect(run.value(line("8_investment_interest_deduction"))).toBe(6650);
  });

  it("a separate California election replaces it", () => {
    const run = evaluate({ [KEYS.caElectedNetCapitalGain]: 500, [KEYS.expensePaid]: 6000 });
    expect(run.value(line("4e_elected_net_capital_gain"))).toBe(500);
  });
});

describe("3526-F4: line 1 takes California's own interest paid", () => {
  it("leaves out interest on debt that carries U.S. obligations (R&TC section 17280)", () => {
    const run = evaluate({ [KEYS.caExpensePaid]: 0 });
    expect(run.value(line("1_investment_interest_paid"))).toBe(0);
    expect(run.value(line("8_investment_interest_deduction"))).toBe(650);
    expect(run.value(line("9_federal_4952_line_8"))).toBe(1900);
    expect(run.value("schedule-ca.4.page2.interest_9_subtractions")).toBe(1250);
  });
});

const ROYALTY = makeRentalFactKey("mineral-royalty");
const royalty = (royaltyActivity: string | undefined) => ({
  propertyType: "royalties",
  royaltiesReceived: 10000,
  expenses: { depreciationOrDepletion: 1000 },
  royaltyActivity,
});

describe("line 4a and a Form 1099-OID", () => {
  const LINE_4A = line("4a_gross_investment_income");
  const oid = (boxes: OidBoxes) => ({
    [makeOidFactKey("granite", "bond")]: { payerName: "Granite Peak Brokerage", ...boxes },
  });

  it("adds a taxable bond's OID, and is a gap or waits with it", () => {
    const answered = { [OID_AS_PRINTED_KEY]: true };
    expect(evaluate({ ...oid({ box1: 100 }), ...answered }).value(LINE_4A)).toBe(5300);
    expect(evaluate({ ...oid({ box1: 100, box6: 200 }), ...answered }).gap(LINE_4A)).toBe(
      OID_PREMIUM_GAP,
    );
    expect(evaluate(oid({ box1: 100 })).value(LINE_4A)).toBeUndefined();
  });

  it("waits for the part of tax-exempt OID that California taxes", () => {
    const key = caScheduleCaAdditionKey("2b");
    expect(evaluate(oid({ box11: 100 })).value(LINE_4A)).toBeUndefined();
    expect(evaluate({ ...oid({ box11: 100 }), [key]: 60 }).value(LINE_4A)).toBe(5260);
  });
});

describe("3526-F5: line 4a takes portfolio royalties and California-taxed interest", () => {
  it("adds a portfolio royalty to line 4a and its Schedule E expenses to line 5", () => {
    const run = evaluate({ [ROYALTY]: royalty("portfolio"), [KEYS.expensePaid]: 20000 });
    expect(run.value(line("4a_gross_investment_income"))).toBe(15200);
    expect(run.value(line("5_investment_expenses"))).toBe(1000);
    expect(run.value(line("8_investment_interest_deduction"))).toBe(14200);
  });

  it("leaves out a nonpassive royalty, and waits on a royalty's activity answer", () => {
    const nonpassive = evaluate({ [ROYALTY]: royalty("nonpassive") });
    expect(nonpassive.value(line("4a_gross_investment_income"))).toBe(5200);
    const unanswered = evaluate({ [ROYALTY]: royalty(undefined) });
    expect(unanswered.value(line("4a_gross_investment_income"))).toBeUndefined();
    expect(unanswered.pending.pendingFacts).toContain(ROYALTY);
  });

  it("adds the stated Schedule CA line 2 column C interest (another state's bonds)", () => {
    const run = evaluate({ [caScheduleCaAdditionKey("2b")]: 2000 });
    expect(run.value(line("4a_gross_investment_income"))).toBe(7200);
  });
});

const TRUST = "lin-family-trust";
const trustK1 = (boxes: Array<{ box: string; amount: number }>) => ({
  form: "1041",
  entityName: "Lin Family Trust",
  entityEin: "00-0003526",
  finalK1: false,
  amendedK1: false,
  isEstate: false,
  boxes,
});

describe("3526-F6: line 4a takes the K-1s' interest, dividends and trust portfolio income", () => {
  it("adds a trust's interest (box 1), dividends (box 2a) and other portfolio income (box 5)", () => {
    const run = evaluate({
      [makeTrustK1FactKey(TRUST)]: trustK1([
        { box: "1", amount: 10000 },
        { box: "2a", amount: 3000 },
        { box: "5", amount: 2000 },
      ]),
      [makeK1HoldingFactKey(TRUST)]: {
        owner: "taxpayer",
        californiaInterestAdjustment: 0,
        californiaDividendAdjustment: 0,
      },
      [KEYS.expensePaid]: 20000,
    });
    expect(run.value(line("4a_gross_investment_income"))).toBe(20200);
    expect(run.value(line("8_investment_interest_deduction"))).toBe(20200);
  });

  it("takes the California Schedule K-1's amounts: 400 of Treasury interest less, 100 of dividends more", () => {
    const withAnswers = (holding: object) =>
      evaluate({
        [makeTrustK1FactKey(TRUST)]: trustK1([
          { box: "1", amount: 10000 },
          { box: "2a", amount: 3000 },
        ]),
        [makeK1HoldingFactKey(TRUST)]: { owner: "taxpayer", ...holding },
      });
    const run = withAnswers({
      californiaInterestAdjustment: -400,
      californiaDividendAdjustment: 100,
    });
    // 5,200 + 10,000 - 400 + 3,000 + 100
    expect(run.value(line("4a_gross_investment_income"))).toBe(17900);
    const waits = withAnswers({ californiaInterestAdjustment: -400 });
    expect(waits.value(line("4a_gross_investment_income"))).toBeUndefined();
    expect(waits.pending.pendingFacts).toContain(makeK1HoldingFactKey(TRUST));
  });
});

/*
 * A fund's K-1 (Form 1065): $4,000 of interest, $3,000 of investment interest
 * expense and $200 of investment expenses. The couple's own $1,250 and the
 * $650 carryover make line 3 $4,900, less than net investment income, so all of
 * it is allowed on both forms.
 */
describe("lines 1, 5, 9 and 10 with a fund's K-1", () => {
  const FUND = "lin-fund";
  const withFund = (tradesFinancialInstruments: boolean, caCarryover: number) =>
    evaluate({
      [makePartnershipK1FactKey(FUND)]: {
        form: "1065",
        entityName: "Lin Fund LP",
        entityEin: "00-0003527",
        finalK1: false,
        amendedK1: false,
        partnerType: "limited",
        boxes: [
          { box: "5", amount: 4000 },
          { box: "13", code: "H", amount: 3000 },
          { box: "20", code: "B", amount: 200 },
        ],
      },
      [makeK1HoldingFactKey(FUND)]: {
        owner: "taxpayer",
        materiallyParticipated: false,
        allInvestmentAtRisk: true,
        partnershipBasisAtStart: 50000,
        tradesFinancialInstruments,
        californiaInterestAdjustment: 0,
        californiaScheduleEAdjustment: 0,
      },
      [KEYS.tradingFundDisallowedCarryover]: 0,
      [KEYS.caDisallowedCarryover]: caCarryover,
    });

  it("adds the K-1's interest to line 1 and its expenses to line 5, as Form 4952 does", () => {
    const run = withFund(false, 650);
    expect(run.value(line("1_investment_interest_paid"))).toBe(4250);
    expect(run.value(line("5_investment_expenses"))).toBe(200);
    expect(run.value(line("8_investment_interest_deduction"))).toBe(4900);
    expect(run.value(line("9_federal_4952_line_8"))).toBe(4900);
    expect(run.value("schedule-a.0.line.9_investment_interest")).toBe(4900);
    expect(run.value(line("10_california_adjustment"))).toBe(0);
  });

  it("compares with all of Form 4952 line 8 when a fund that trades has a part on Schedule E", () => {
    const run = withFund(true, 650);
    expect(run.value("schedule-a.0.line.9_investment_interest")).toBe(1900);
    expect(run.value(line("9_federal_4952_line_8"))).toBe(4900);
    expect(run.value(line("10_california_adjustment"))).toBe(0);
  });

  it("splits no difference between Schedule CA's two parts for a fund that trades", () => {
    expect(withFund(false, 1000).value(line("10_california_adjustment"))).toBe(350);
    const run = withFund(true, 1000);
    expect(run.value(line("8_investment_interest_deduction"))).toBe(5250);
    expect(run.gap(line("10_california_adjustment"))).toContain("Schedule E");
    expect(run.value("schedule-ca.4.page2.interest_9_additions")).toBeUndefined();
  });
});

const SALE_KEY = base.facts.find((fact) => fact.key.includes(".trades."))?.key;

describe("3526-F7: lines 4b and 4c are California's gains", () => {
  it("takes a sale's California basis", () => {
    const sale = base.facts.find((fact) => fact.key === SALE_KEY)!.value as { costBasis: number };
    // A California basis $10,000 lower: a $10,000 larger long-term gain.
    const run = evaluate({ [californiaBasisKeyOf(SALE_KEY!)]: sale.costBasis - 10000 });
    expect(run.value(line("4b_net_gain_investment_property"))).toBe(47109);
    expect(run.value(line("4c_net_capital_gain_investment_property"))).toBe(47109);
  });

  // The base's long-term gain is 37,109; a K-1's federal gain joins it on Schedule D.
  const k1Gain = (boxes: Array<{ box: string; amount: number }>, californiaCapitalGain?: number) =>
    evaluate({
      [makeTrustK1FactKey(TRUST)]: trustK1(boxes),
      [makeK1HoldingFactKey(TRUST)]: { owner: "taxpayer", californiaCapitalGain },
    });

  it("takes a K-1's California gain in the holding period of its federal gain", () => {
    const run = k1Gain([{ box: "4a", amount: 5000 }], 9000);
    expect(run.value(line("4b_net_gain_investment_property"))).toBe(46109);
    expect(run.value(line("4c_net_capital_gain_investment_property"))).toBe(46109);
    const shortTerm = k1Gain([{ box: "3", amount: 5000 }], 9000);
    expect(shortTerm.value(line("4b_net_gain_investment_property"))).toBe(46109);
    expect(shortTerm.value(line("4c_net_capital_gain_investment_property"))).toBe(37109);
  });

  it("is a gap when the K-1 has both terms and California's net gain is another amount", () => {
    const both = [
      { box: "3", amount: 2000 },
      { box: "4a", amount: 3000 },
    ];
    expect(k1Gain(both, 9000).gap(line("4b_net_gain_investment_property"))).toContain(
      "long-term part",
    );
    expect(k1Gain(both, 5000).value(line("4b_net_gain_investment_property"))).toBe(42109);
  });

  it("waits for a K-1's California gain", () => {
    const run = k1Gain([{ box: "4a", amount: 5000 }]);
    expect(run.value(line("4b_net_gain_investment_property"))).toBeUndefined();
    expect(run.pending.pendingFacts).toContain(makeK1HoldingFactKey(TRUST));
  });

  it("takes California's capital loss carryover, and asks for its long-term part", () => {
    const changes = {
      [CAPITAL_LOSS_CARRYOVER_KEYS.shortTerm]: 0,
      [CAPITAL_LOSS_CARRYOVER_KEYS.longTerm]: 0,
      [CA_CAPITAL_LOSS_CARRYOVER_KEY]: 5000,
    };
    const asks = evaluate(changes);
    expect(asks.value(line("4b_net_gain_investment_property"))).toBeUndefined();
    expect(asks.pending.pendingFacts).toContain(KEYS.caLongTermLossCarryover);
    const shortTerm = evaluate({ ...changes, [KEYS.caLongTermLossCarryover]: 0 });
    expect(shortTerm.value(line("4b_net_gain_investment_property"))).toBe(32109);
    expect(shortTerm.value(line("4c_net_capital_gain_investment_property"))).toBe(32109);
  });
});

describe("3526-F8: line 5 and line 6", () => {
  it("line 6 waits while line 5 waits on the investment expenses answer", () => {
    const run = evaluate({ [KEYS.investmentExpenses]: undefined });
    expect(run.value(line("5_investment_expenses"))).toBeUndefined();
    expect(run.value(line("6_net_investment_income"))).toBeUndefined();
    expect(run.pending.pendingFacts).toContain(KEYS.investmentExpenses);
  });

  it("takes the allowed part of the California investment fees", () => {
    const run = evaluate({ [CA_MISC_DEDUCTION_KEYS.investmentFees]: 1000000 });
    const line25 = run.value("schedule-ca.5.page2.job_expenses_25_net") as number;
    expect(line25).toBeGreaterThan(0);
    expect(run.value(line("5_investment_expenses"))).toBe(line25);
  });
});

describe("3526-F9: line 9 is 0 when there is no federal deduction", () => {
  it("keeps a California-only carryover's deduction on Schedule CA line 9 column C", () => {
    const run = evaluate(
      {
        [KEYS.expensePaid]: 0,
        [KEYS.disallowedCarryover]: 0,
        [KEYS.caDisallowedCarryover]: 500,
        [KEYS.electedQualifiedDividendsAndGain]: 0,
      },
      { "decisions.scope.must_file_4952": false },
    );
    expect(run.value(line("8_investment_interest_deduction"))).toBe(500);
    expect(run.value(line("9_federal_4952_line_8"))).toBe(0);
    expect(run.value(line("10_california_adjustment"))).toBe(500);
    expect(run.value("schedule-ca.4.page2.interest_9_additions")).toBe(500);
  });
});
