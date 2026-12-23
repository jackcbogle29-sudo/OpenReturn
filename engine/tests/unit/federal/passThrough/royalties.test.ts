/*
 * K-1 royalties (passThrough/royalties.ts): Form 1065 box 7 and Form 1120-S box
 * 6 on Schedule E line 4, with code I on line 19
 * (irs-1065k1-inst-2025::sec::box-7-royalties::b01,
 * ::box-13-other-deductions::b09; irs-1120sk1-inst-2025::sec::box-6-royalties::b01,
 * ::box-12-other-deductions::b09). Single, Florida; made-up entities. Every
 * amount is worked by hand in the comment next to it.
 */

import { describe, expect, it } from "vitest";
import {
  FOREIGN_PARTNERSHIP_1099_OVERLAP_KEY,
  INVESTMENT_INTEREST_KEYS,
  makeInterestFactKey,
  makeMiscIncomeFactKey,
  makeRentalFactKey,
  RENTAL_KEYS,
  type K1Box,
  type PartnershipK1FactValue,
  type RentalFactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { FOREIGN_PARTNERSHIP_1099_OVERLAP_GAP } from "../../../../src/federal/passThrough/foreign1099Overlap.js";
import { itemsOf, type PassThroughEntity } from "../../../../src/federal/passThrough/items.js";
import { k1RoyaltyExpenses } from "../../../../src/federal/passThrough/royalties.js";
import {
  decisionsWith,
  evaluateK1s,
  limitedPartner,
  LP_HOLDING_KEY,
  LP_KEY,
  row,
  shareholder,
} from "./k1Return.js";

const partI = (run: ReturnType<typeof evaluateK1s>, line: string) =>
  run.value("schedule-e", `0.line.${line}`);
const partIGap = (run: ReturnType<typeof evaluateK1s>, line: string) =>
  run.gapOf("schedule-e", `0.line.${line}`);
const LINE_41 = "1.line.41_total_income_or_loss";

const ROYALTIES: K1Box = { box: "7", amount: 12000 };
const EXPENSES: K1Box = { box: "13", code: "I", amount: 2000 };
const INTEREST: K1Box = { box: "5", amount: 3000 };

describe("an S corporation's box 6 (example A)", () => {
  it("is a royalty column next to the shareholder's box 1 on line 28", () => {
    const run = evaluateK1s(
      shareholder([
        { box: "1", amount: 4200 },
        { box: "6", amount: 600 },
      ]),
    );
    expect(partI(run, "1b_property_type_a")).toBe("6");
    expect(partI(run, "4_royalties_received_a")).toBe(600);
    expect(partI(run, "19_other_a")).toBeUndefined();
    expect(partI(run, "21_income_or_loss_a")).toBe(600);
    expect(partI(run, "23b_total_royalties")).toBe(600);
    expect(partI(run, "26_total_income_or_loss")).toBe(600);
    expect(run.value("schedule-e", "1.line.28_row_a_col_k_nonpassive_income")).toBe(4200);
    // 600 + 4,200.
    expect(run.value("schedule-e", LINE_41)).toBe(4800);
    expect(run.value("form-1040", "line.11a")).toBe(404800);
    expect(run.files("form-8582")).toBe(false);
    // Line A asks about every Part I column.
    expect(run.missingOf("schedule-e")).toEqual([RENTAL_KEYS.paymentsRequire1099]);
  });

  it("with box 12 code I above the royalties, line 25 takes the loss", () => {
    const run = evaluateK1s(
      shareholder([
        { box: "6", amount: 600 },
        { box: "12", code: "I", amount: 900 },
      ]),
    );
    expect(partI(run, "19_other_description")).toBe("From Schedule K-1 (Form 1120-S)");
    expect(partI(run, "19_other_a")).toBe(900);
    // 600 − 900.
    expect(partI(run, "21_income_or_loss_a")).toBe(-300);
    expect(partI(run, "22_deductible_loss_a")).toBeUndefined();
    expect(partI(run, "25_losses")).toBe(300);
    expect(run.value("form-1040", "line.11a")).toBe(399700);
  });
});

describe("a partnership's box 7 with code I (example B)", () => {
  const investing: TaxFactRow[] = [
    row("investment_income", INVESTMENT_INTEREST_KEYS.expensePaid, 9000),
    row("investment_income", INVESTMENT_INTEREST_KEYS.disallowedCarryover, 0),
    row("investment_income", INVESTMENT_INTEREST_KEYS.electedQualifiedDividendsAndGain, 0),
    row("investment_income", INVESTMENT_INTEREST_KEYS.investmentExpenses, 0),
    row("charitable", "charitable.cash", 30000),
    row("charitable", "charitable.all_to_fifty_percent_organizations", true),
  ];
  const itemized = decisionsWith("decisions.itemize_vs_standard", "itemized");

  it("goes to Schedule E, Form 4952 and Form 8960", () => {
    const run = evaluateK1s(
      [...limitedPartner([INTEREST, ROYALTIES, EXPENSES]), ...investing],
      itemized,
    );
    expect(partI(run, "4_royalties_received_a")).toBe(12000);
    expect(partI(run, "19_other_description")).toBe("From Schedule K-1 (Form 1065)");
    expect(partI(run, "19_other_a")).toBe(2000);
    expect(partI(run, "20_total_expenses_a")).toBe(2000);
    expect(partI(run, "21_income_or_loss_a")).toBe(10000);
    expect(run.value("schedule-e", LINE_41)).toBe(10000);
    // The K-1 has no item for Part II.
    expect(run.value("schedule-e", "1.line.28_row_a_col_a_name")).toBeUndefined();
    // 400,000 + 3,000 of interest + 10,000.
    expect(run.value("form-1040", "line.11a")).toBe(413000);
    // 3,000 + 12,000 gross; code I on line 5.
    expect(run.value("form-4952", "0.line.4a_gross_investment_income")).toBe(15000);
    expect(run.value("form-4952", "0.line.5_investment_expenses")).toBe(2000);
    expect(run.value("form-4952", "0.line.6_net_investment_income")).toBe(13000);
    expect(run.value("form-4952", "0.line.8_investment_interest_deduction")).toBe(9000);
    expect(run.value("form-8960", "0.line.1")).toBe(3000);
    expect(run.value("form-8960", "0.line.4a")).toBe(10000);
    expect(run.value("form-8960", "0.line.4b")).toBeUndefined();
    expect(run.value("form-8960", "0.line.8")).toBe(13000);
    // 13,000 − 9,000 of investment interest; 3.8% of 4,000.
    expect(run.value("form-8960", "0.line.12")).toBe(4000);
    expect(run.value("form-8960", "0.line.17")).toBe(152);
    expect(run.files("form-8582")).toBe(false);
    expect(run.files("form-8995")).toBe(false);
  });

  it("code I limits the interest deduction that the interest income alone would allow", () => {
    // Interest of 3,000 is above the 2,900 paid, but 3,000 less 2,000 of code I leaves 1,000.
    const run = evaluateK1s(
      [
        ...limitedPartner([EXPENSES]),
        row("investment_income", makeInterestFactKey("bank"), { payerName: "Bank", box1: 3000 }),
        ...investing.filter(({ key }) => key !== INVESTMENT_INTEREST_KEYS.expensePaid),
        row("investment_income", INVESTMENT_INTEREST_KEYS.expensePaid, 2900),
      ],
      itemized,
    );
    expect(run.value("form-4952", "0.line.5_investment_expenses")).toBe(2000);
    expect(run.value("form-4952", "0.line.8_investment_interest_deduction")).toBe(1000);
    expect(run.value("schedule-a", "0.line.9_investment_interest")).toBe(1000);
  });

  it("the basis limit cuts code I before line 19", () => {
    // Basis: 0 + 3,000 + 12,000 − 14,000 distributed = 1,000 for the 2,000 of code I.
    const run = evaluateK1s(
      limitedPartner([INTEREST, ROYALTIES, EXPENSES, { box: "19", code: "A", amount: 14000 }], {
        partnershipBasisAtStart: 0,
      }),
    );
    expect(partI(run, "4_royalties_received_a")).toBe(12000);
    expect(partI(run, "19_other_a")).toBe(1000);
    expect(partI(run, "21_income_or_loss_a")).toBe(11000);
    expect(run.value("form-1040", "line.11a")).toBe(414000);
  });

  it("code I with no basis left and no royalty has no column", () => {
    const run = evaluateK1s(
      limitedPartner([INTEREST, EXPENSES, { box: "19", code: "A", amount: 3000 }], {
        partnershipBasisAtStart: 0,
      }),
    );
    expect(partI(run, "1b_property_type_a")).toBeUndefined();
    expect(partI(run, "19_other_a")).toBeUndefined();
    expect(run.value("form-1040", "line.11a")).toBe(403000);
  });
});

describe("oil and gas depletion that nobody figured", () => {
  it("box 20 code T: lines 4 and 19 print, and the net is a gap that names the question", () => {
    const run = evaluateK1s(limitedPartner([ROYALTIES, EXPENSES, { box: "20", code: "T" }]));
    expect(partI(run, "4_royalties_received_a")).toBe(12000);
    expect(partI(run, "19_other_a")).toBe(2000);
    for (const line of [
      "18_depreciation_or_depletion_a",
      "20_total_expenses_a",
      "21_income_or_loss_a",
    ]) {
      expect(partIGap(run, line)).toMatch(/box 20 code T.*depletion deduction for each property/);
    }
    expect(partI(run, "26_total_income_or_loss")).toBeUndefined();
    expect(run.gapOf("schedule-e", LINE_41)).toMatch(/oil and gas depletion/);
    expect(run.value("form-1040", "line.11a")).toBeUndefined();
  });

  it("box 17 code R on an S corporation's K-1", () => {
    const run = evaluateK1s(
      shareholder([
        { box: "6", amount: 600 },
        { box: "17", code: "R" },
      ]),
    );
    expect(partI(run, "4_royalties_received_a")).toBe(600);
    expect(partIGap(run, "21_income_or_loss_a")).toMatch(/box 17 code R/);
    expect(run.value("form-1040", "line.11a")).toBeUndefined();
  });

  it("holds a K-1 with business income and no royalty too", () => {
    const run = evaluateK1s(
      shareholder([
        { box: "1", amount: 4200 },
        { box: "17", code: "R", amount: 900 },
      ]),
    );
    expect(run.gapOf("schedule-e", LINE_41)).toMatch(/box 17 code R/);
    expect(run.value("form-1040", "line.11a")).toBeUndefined();
  });
});

describe("a royalty amount that is not known", () => {
  it("a royalty printed STMT waits on the K-1", () => {
    const run = evaluateK1s(limitedPartner([{ box: "7" }]));
    expect(partI(run, "4_royalties_received_a")).toBeUndefined();
    expect(run.missingOf("schedule-e")).toContain(LP_KEY);
    expect(partI(run, "26_total_income_or_loss")).toBeUndefined();
    expect(run.value("form-1040", "line.11a")).toBeUndefined();
  });

  it("a royalty below 0 is a gap on its line", () => {
    const run = evaluateK1s(limitedPartner([{ box: "7", amount: -500 }]));
    expect(partIGap(run, "4_royalties_received_a")).toMatch(/royalties \(box 7\) is below 0/);
    expect(run.gapOf("schedule-e", LINE_41)).toMatch(/below 0/);
    expect(run.value("form-1040", "line.11a")).toBeUndefined();
  });

  it("a foreign partnership's royalties wait while a Form 1099-MISC may report them too", () => {
    const royalty: RentalFactValue = {
      owner: "taxpayer",
      propertyType: "royalties",
      royaltiesReceived: 12000,
      royaltyActivity: "portfolio",
      qualifiedBusiness: false,
      tradeOrBusiness: false,
    };
    const facts = [
      ...limitedPartner([ROYALTIES], {}, { foreignPartnership: true }),
      row("other", makeMiscIncomeFactKey("patents"), {
        payerName: "Patent Payer",
        rentalPropertyId: "patents",
        box2: 12000,
      }),
      row("rental", makeRentalFactKey("patents"), royalty),
      row("rental", RENTAL_KEYS.paymentsRequire1099, false),
    ];
    const answered = (overlap: boolean) =>
      evaluateK1s([...facts, row("k1", FOREIGN_PARTNERSHIP_1099_OVERLAP_KEY, overlap)]);
    const asked = evaluateK1s(facts);
    expect(partI(asked, "4_royalties_received_b")).toBeUndefined();
    expect(asked.missingOf("form-1040")).toContain(FOREIGN_PARTNERSHIP_1099_OVERLAP_KEY);
    expect(asked.value("form-1040", "line.11a")).toBeUndefined();
    expect(partIGap(answered(true), "4_royalties_received_b")).toBe(
      FOREIGN_PARTNERSHIP_1099_OVERLAP_GAP,
    );
    // Two separate royalties: 400,000 + 12,000 + 12,000.
    expect(answered(false).value("form-1040", "line.11a")).toBe(424000);
  });
});

describe("the columns", () => {
  it("follow the return's own properties, on a second page after three", () => {
    const property = (id: string, amount: number) =>
      row("rental", makeRentalFactKey(id), {
        owner: "taxpayer",
        propertyType: "royalties",
        royaltiesReceived: amount,
        royaltyActivity: "portfolio",
        qualifiedBusiness: false,
        tradeOrBusiness: false,
      });
    const run = evaluateK1s([
      property("one", 100),
      property("two", 200),
      property("three", 300),
      ...limitedPartner([ROYALTIES, EXPENSES]),
    ]);
    expect(partI(run, "4_royalties_received_c")).toBe(300);
    expect(run.result.filingInfo.rentalProperties?.[3]).toMatchObject({
      factKey: LP_KEY,
      column: "a",
      copyIndex: 1,
    });
    // 600 + 12,000; line 26: 600 + 10,000.
    expect(partI(run, "23b_total_royalties")).toBe(12600);
    expect(partI(run, "26_total_income_or_loss")).toBe(10600);
  });
});

describe("Form 4952 line 5 next to the K-1's code B", () => {
  const entity = (boxes: K1Box[]): PassThroughEntity => {
    const k1: PartnershipK1FactValue = {
      form: "1065",
      entityName: "Fund LP",
      entityEin: "00-0008201",
      boxes,
    };
    return {
      key: LP_KEY,
      holdingKey: LP_HOLDING_KEY,
      form: "1065",
      name: k1.entityName,
      ein: k1.entityEin,
      k1,
      items: itemsOf(LP_KEY, k1),
      priorYearItems: [],
    };
  };
  const line5 = (boxes: K1Box[]) =>
    k1RoyaltyExpenses({
      key: LP_KEY,
      value: { propertyType: "royalties", expenses: { other: 500 } },
      entity: entity([{ box: "13", code: "I", amount: 500 }, ...boxes]),
    }).amount;
  const codeB = (amount: number): K1Box => ({ box: "20", code: "B", amount });
  const codeAE: K1Box = { box: "13", code: "AE", amount: 1000 };

  it("adds only the code I that code B leaves out", () => {
    expect(line5([])).toBe(500);
    // 1,500 is 1,000 of code AE and all of code I.
    expect(line5([codeAE, codeB(1500)])).toBe(0);
    // 1,000 is code AE alone.
    expect(line5([codeAE, codeB(1000)])).toBe(500);
    // 200 of the 500 is in code B.
    expect(line5([codeB(200)])).toBe(300);
  });
});
