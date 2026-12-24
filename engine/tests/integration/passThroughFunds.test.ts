import { describe, expect, it } from "vitest";
import { evaluateScenario, pendingInputs } from "../../src";
import {
  makeForm8949BoxDecisionKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeSCorporationK1FactKey,
  makeTradeFactKey,
  makeW2FactKey,
  type K1Box,
  type K1HoldingFactValue,
} from "../../src/facts";
import type { TaxFactRow } from "../../src/facts/rows";
import { decisionRow, identityFact } from "../helpers/fixtureBuilders";

/*
 * Whole returns with investment fund and working partner K-1s. Pat Probe is
 * made up: single, Texas, 2025, wages of $500,000 unless said, the standard
 * deduction. The expected amounts are worked by hand:
 * - tax on 584,250 of taxable income (600,000 less 15,750): 57,231 plus 35% of
 *   the part above 250,525 is 174,034.75; Additional Medicare Tax 0.9% of
 *   300,000 is 2,700; together 176,735;
 * - net investment income tax: 3.8% of the net investment income, all of it
 *   under the MAGI above 200,000.
 */

const WHO = { userId: "fund-k1s", taxYear: 2025 };

const row = (category: string, key: string, value: unknown): TaxFactRow => ({
  id: `f-${key}`,
  ...WHO,
  category,
  key,
  value,
  sourceNote: "made up for this test",
  createdAt: "2026-12-23T00:00:00Z",
});

const address = { line1: "1 Oak St", city: "Amarillo", state: "TX", zip: "79101" };

const own = (wages: number): TaxFactRow[] => [
  ...Object.entries({
    "name.first": "Pat",
    "name.last": "Probe",
    ssn: "400-00-4101",
    dob: "02/11/1972",
    "address.street": address.line1,
    "address.city": address.city,
    "address.state": address.state,
    "address.zip": address.zip,
    occupation: "Manager",
    phone: "806-555-0141",
  }).map(([suffix, value]) => identityFact({ ...WHO, suffix, value })),
  row("wages", makeW2FactKey("acme"), {
    owner: "taxpayer",
    employerName: "Acme Test Co.",
    employerEin: "00-0004101",
    employerAddress: address,
    employee: { firstName: "Pat", lastName: "Probe", ssn: "400-00-4101", address },
    box1: wages,
    box2: 140000,
    box3: Math.min(wages, 176100),
    box4: Math.min(wages, 176100) * 0.062,
    box5: wages,
    box6: wages * 0.0145 + Math.max(0, wages - 200000) * 0.009,
  }),
];

const DECISIONS = {
  "decisions.scope.must_file_federal": true,
  "decisions.scope.filing_status": "single",
  "decisions.scope.has_digital_assets": false,
  "decisions.scope.has_reportable_sales": false,
  "decisions.scope.must_file_8997": false,
  "decisions.itemize_vs_standard": "standard",
  "decisions.scope.has_foreign_financial_account": false,
  "decisions.scope.has_foreign_trust": false,
  "decisions.scope.must_file_ca_540": false,
  "decisions.scope.ca_residency": "non_resident",
  "decisions.refund.refund_full_overpayment_federal": true,
};

const INVESTOR: K1HoldingFactValue = {
  owner: "taxpayer",
  materiallyParticipated: false,
  partnershipBasisAtStart: 80000,
  allInvestmentAtRisk: true,
  netIncomeSource: "none",
};

/* One partnership K-1 and its holding. */
const partnership = (
  id: string,
  boxes: K1Box[],
  answers: K1HoldingFactValue = {},
): TaxFactRow[] => [
  row("k1", makePartnershipK1FactKey(id), {
    form: "1065",
    entityName: `${id} LP`,
    entityEin: "00-0001065",
    partnerType: "limited",
    boxes,
  }),
  row("k1", makeK1HoldingFactKey(id), { ...INVESTOR, ...answers }),
];

function run(facts: TaxFactRow[], wages = 500000, more: Record<string, unknown> = {}) {
  const result = evaluateScenario({
    filing: { id: WHO.userId, taxYear: WHO.taxYear },
    facts: [...own(wages), ...facts],
    decisions: Object.entries({ ...DECISIONS, ...more }).map(([key, decision]) =>
      decisionRow({ ...WHO, key, decision, rationale: "test" }),
    ),
    authEmail: null,
  });
  const field = (fieldId: string) =>
    result.forms.get(fieldId.split(".")[0])?.fields.find((entry) => entry.fieldId === fieldId)
      ?.result;
  const value = (fieldId: string) => {
    const found = field(fieldId);
    return found?.ok ? found.value : undefined;
  };
  const files = (formId: string) => {
    const form = result.forms.get(formId);
    return form?.mustFile.ok === true && form.mustFile.value === true;
  };
  const reason = (fieldId: string) => {
    const found = field(fieldId);
    return found?.ok === false ? (found.reason ?? "") : undefined;
  };
  const agi = value("form-1040.line.11a");
  const tax = value("form-1040.line.24");
  return { value, reason, files, agi, tax, pending: pendingInputs(result).pendingFacts };
}

const LINE_28 = "schedule-e.1.line.28_row";
const TRADER = { tradesFinancialInstruments: true };

describe("a fund that trades for its owners' account is not passive (cfr-26-2025::sec::s1.469-1t::e-6-i)", () => {
  const otherLoss = partnership("Losing", [{ box: "1", amount: -20000 }]);

  it("does not let its income free another K-1's passive loss, and taxes it as net investment income", () => {
    const { agi, value } = run([
      ...partnership("Trading", [{ box: "1", amount: 20000 }], TRADER),
      ...otherLoss,
    ]);
    expect(agi).toBe(520000);
    expect(value(`${LINE_28}_a_col_k_nonpassive_income`)).toBe(20000);
    expect(value(`${LINE_28}_b_col_g_passive_loss_allowed`)).toBeUndefined();
    expect(value("form-8960.0.line.17")).toBe(760);
  });

  it("deducts its loss this year in column (i)", () => {
    const { agi, value, files } = run(
      partnership("Trading", [{ box: "1", amount: -20000 }], TRADER),
    );
    expect(agi).toBe(480000);
    expect(value(`${LINE_28}_a_col_i_nonpassive_loss_allowed`)).toBe(20000);
    expect(files("form-8582")).toBe(false);
  });

  it("asks nothing about participation: the answer does not change the result", () => {
    const answers = { ...TRADER, materiallyParticipated: undefined, netIncomeSource: undefined };
    const { agi, pending } = run(partnership("Trading", [{ box: "1", amount: 20000 }], answers));
    expect(agi).toBe(520000);
    expect(pending).toEqual([]);
  });

  it("files Form 8960 for an owner who works in it and has no other investment income", () => {
    const boxes = [{ box: "1", amount: 100000 }];
    const works = { materiallyParticipated: true };
    expect(run(partnership("Operating", boxes, works)).tax).toBe(176735);
    expect(run(partnership("Trading", boxes, { ...works, ...TRADER })).tax).toBe(180535);
  });

  it("passes the business income of an S corporation that trades", () => {
    const { agi, tax } = run([
      row("k1", makeSCorporationK1FactKey("desk"), {
        form: "1120-S",
        entityName: "Trading Desk, Inc.",
        entityEin: "00-0001120",
        boxes: [{ box: "1", amount: 100000 }],
      }),
      row("k1", makeK1HoldingFactKey("desk"), { ...INVESTOR, ...TRADER }),
    ]);
    expect(agi).toBe(600000);
    expect(tax).toBe(180535);
  });

  it("allows its business credit this year: the credit is not passive", () => {
    const credit = { box: "15", code: "J", amount: 1000 };
    const boxes = [{ box: "1", amount: 100000 }, credit];
    const works = { materiallyParticipated: true };
    expect(run(partnership("Operating", boxes, works)).tax).toBe(175735);
    expect(run(partnership("Trading", boxes, TRADER)).tax).toBe(179535);
  });
});

describe("codes that need nothing from an individual", () => {
  const interest = { box: "5", amount: 1000 };
  // irs-1065k1-inst-2025::sec::box-20-other-information::b13, ::b20, ::box-6c-dividend-equivalents::b01
  const forOthers = [
    { box: "6c", amount: 300 },
    { box: "20", code: "N", amount: 400 },
    { box: "20", code: "V" },
    { box: "20", code: "AA" },
    { box: "20", code: "AX", amount: 900 },
  ];

  it("leave the return as it is without them, with nothing pending", () => {
    const { agi, tax, pending } = run(partnership("Fund", [interest, ...forOthers]));
    expect(agi).toBe(501000);
    expect(tax).toBe(run(partnership("Fund", [interest])).tax);
    expect(pending).toEqual([]);
  });

  it("say that an IRA's K-1 (box 20 code AR) does not belong on the return", () => {
    const ira = run(partnership("Fund", [interest, { box: "20", code: "AR", amount: 1 }]));
    expect(ira.agi).toBeUndefined();
    expect(ira.reason("schedule-e.1.line.41_total_income_or_loss")).toContain("IRA");
  });

  it("make business interest expense its own loss class only when the basis is short", () => {
    const boxes = [
      { box: "1", amount: -5000 },
      { box: "20", code: "N", amount: 2000 },
    ];
    const works = { materiallyParticipated: true };
    expect(run(partnership("Fund", boxes, works)).agi).toBe(495000);
    const short = run(partnership("Fund", boxes, { ...works, partnershipBasisAtStart: 3000 }));
    expect(short.agi).toBeUndefined();
    expect(short.reason("schedule-e.1.line.41_total_income_or_loss")).toContain("box 20 code N");
  });
});

describe("a net investment income statement (box 20 code Y)", () => {
  const boxes = [
    { box: "5", amount: 1000 },
    { box: "20", code: "Y" },
  ];

  it("leaves AGI complete and makes only the net investment income tax a gap that names the fund", () => {
    const { agi, tax, reason, pending } = run(partnership("Fund", boxes));
    expect(agi).toBe(501000);
    expect(tax).toBeUndefined();
    expect(reason("form-8960.0.line.7")).toContain("Fund LP");
    expect(reason("form-8960.0.line.13")).toContain("Fund LP");
    expect(pending).toEqual([]);
  });

  it("is a gap for lower wages too: the statement may raise MAGI", () => {
    const { agi, tax } = run(partnership("Fund", boxes), 150000);
    expect(agi).toBe(151000);
    expect(tax).toBeUndefined();
  });

  it("files Form 8960 with no other investment income on the return", () => {
    const { files, tax } = run(partnership("Fund", [{ box: "20", code: "Y" }]));
    expect(files("form-8960")).toBe(true);
    expect(tax).toBeUndefined();
  });
});

describe("a working partner's guaranteed payments (irs-8960-inst-2025::sec::special-rule-for-self-employed::b01)", () => {
  const works = { materiallyParticipated: true };
  const boxes = [
    { box: "1", amount: 50000 },
    { box: "4a", amount: 100000 },
    { box: "4c", amount: 100000 },
    { box: "5", amount: 1000 },
    { box: "14", code: "A", amount: 150000 },
  ];

  it("leave net investment income with the self-employment earnings they are in", () => {
    const { value } = run(partnership("Firm", boxes, works));
    expect(value("form-8960.0.line.4a")).toBe(150000);
    expect(value("form-8960.0.line.4b")).toBe(-150000);
    expect(value("form-8960.0.line.17")).toBe(38);
  });

  it("leave with a passive partner's box 1 when the earnings hold it, and only then", () => {
    const interest = { box: "5", amount: 1000 };
    const line4b = (earnings: K1Box[]) =>
      run(partnership("Firm", [{ box: "1", amount: 50000 }, interest, ...earnings]));
    const all = line4b([{ box: "14", code: "A", amount: 50000 }]);
    expect(all.value("form-8960.0.line.4a")).toBe(50000);
    expect(all.value("form-8960.0.line.4b")).toBe(-50000);
    expect(all.value("form-8960.0.line.17")).toBe(38);
    const limitedPartner = [
      { box: "4a", amount: 100000 },
      { box: "14", code: "A", amount: 100000 },
    ];
    expect(line4b(limitedPartner).value("form-8960.0.line.4b")).toBe(-100000);
    expect(line4b([]).value("form-8960.0.line.4b")).toBeUndefined();
    const part = line4b([{ box: "14", code: "A", amount: 30000 }]);
    expect(part.reason("form-8960.0.line.4b")).toContain("(box 1)");
  });

  // Decision 8960-2: 150,000 is box 4a and box 1, so the 10,000 stays, with 1,000 of interest: 3.8% of 11,000.
  it("stay for capital (box 4b), which the earnings do not hold", () => {
    const { value } = run(partnership("Firm", [...boxes, { box: "4b", amount: 10000 }], works));
    expect(value("form-8960.0.line.4a")).toBe(160000);
    expect(value("form-8960.0.line.4b")).toBe(-150000);
    expect(value("form-8960.0.line.17")).toBe(418);
  });

  it.each([
    ["printed only as a larger total (box 4c)", boxes.filter(({ box }) => box !== "4a")],
    ["for services with no box 14 code A", boxes.filter(({ box }) => box !== "14")],
  ])("stay a gap %s", (_, printed) => {
    const { reason } = run(partnership("Firm", printed, works));
    expect(reason("form-8960.0.line.4b")).toContain("guaranteed payments");
  });
});

describe("the sale of a fund interest", () => {
  const boxes = [{ box: "5", amount: 1000 }];
  const SALE = makeTradeFactKey("private", "fund-interest");
  const sold = { disposedOfEntirely: true, gainOnDisposition: 50000 };
  const recorded = row("investment_income", SALE, {
    tradeId: "fund-interest",
    description: "Partnership interest, Fund LP",
    dateAcquired: "05/01/2018",
    dateSold: "11/14/2025",
    proceeds: 131000,
    costBasis: 81000,
    noShareCount: true,
  });

  it("waits on the holding while no recorded sale has the gain", () => {
    const { agi, pending } = run(partnership("Fund", boxes, sold));
    expect(agi).toBeUndefined();
    expect(pending).toContain(makeK1HoldingFactKey("Fund"));
  });

  it("adds the gain once, from the sale", () => {
    const answers = { ...sold, dispositionSaleKeys: [SALE] };
    const facts = [...partnership("Fund", boxes, answers), recorded];
    const { agi, pending, value } = run(facts, 500000, {
      "decisions.scope.has_reportable_sales": true,
      [makeForm8949BoxDecisionKey("fund-interest")]: "partII.boxF",
    });
    expect(value("schedule-d.0.line.15_net_long_term_gain_loss")).toBe(50000);
    expect(agi).toBe(551000);
    expect(pending).toEqual([]);
  });
});
