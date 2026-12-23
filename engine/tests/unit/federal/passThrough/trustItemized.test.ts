/*
 * A trust K-1's itemized deductions on Schedule A: box 10 on line 16
 * (irs-1041k1-inst-2025::sec::box-10-estate-tax-deduction-including-certain::b01)
 * and box 11 code B by its statement
 * (::box-11-code-b-excess-deductions-on::b01). The couple earns $450,000, under
 * the $500,000 where the line 5e limit of $40,000 starts to fall.
 */

import { describe, expect, it } from "vitest";
import { NET_INVESTMENT_INCOME_KEYS, type K1Box } from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import {
  CHARITABLE_CASH,
  ITEMIZED,
  itemizedFacts,
  TRUST_K1_KEY,
  trustFact,
  trustReturn,
} from "./trustReturn.js";

const GENERAL_SALES_TAX = "state_local_tax.general_sales_tax";
const ELECT_SALES_TAX = "decisions.itemized.elect_general_sales_tax";

interface Added {
  facts?: TaxFactRow[];
  decisions?: Record<string, unknown>;
  realEstateTax?: number;
}

const itemizing = (
  boxes: K1Box[],
  { facts = [], decisions = {}, realEstateTax = 5000 }: Added = {},
) =>
  trustReturn({
    boxes,
    facts: [...itemizedFacts(realEstateTax), ...facts],
    decisions: { ...ITEMIZED, ...decisions },
  });

const excess = (kind: K1Box["kind"], amount?: number): K1Box => ({
  box: "11",
  code: "B",
  kind,
  amount,
});

const line = {
  stateTax: "schedule-a.0.line.5a_state_local_income_or_sales_tax",
  realEstate: "schedule-a.0.line.5b_real_estate_taxes",
  personalProperty: "schedule-a.0.line.5c_personal_property_taxes",
  taxes: "schedule-a.0.line.5d_total_state_local_taxes",
  taxesAllowed: "schedule-a.0.line.5e_salt_cap",
  allTaxes: "schedule-a.0.line.7_total_taxes",
  other: "schedule-a.0.line.16_other_itemized_deductions_amount",
  otherText: "schedule-a.0.line.16_other_itemized_deductions_description",
  total: "schedule-a.0.line.17_total_itemized_deductions",
};

const TAXES: K1Box[] = [
  excess("state_income_tax", 2500.3),
  excess("real_estate_tax", 1000.4),
  excess("personal_property_tax", 75),
];

describe("Schedule A with a trust K-1", () => {
  it("adds the trust's taxes to the couple's own, and the estate tax on line 16", () => {
    const { value, gap, missing } = itemizing([{ box: "10", amount: 1200 }, ...TAXES], {
      decisions: { "decisions.scope.must_file_6251": true },
      realEstateTax: 5000.4,
    });
    expect(value(line.stateTax)).toBe(2500);
    // 5,000.40 + 1,000.40 is 6,000.80: the line rounds once.
    expect(value(line.realEstate)).toBe(6001);
    expect(value(line.personalProperty)).toBe(375);
    expect(value(line.taxes)).toBe(8876);
    expect(value(line.taxesAllowed)).toBe(8876);
    expect(value(line.other)).toBe(1200);
    expect(value(line.otherText)).toBe(
      "Federal Estate Tax on Income in Respect of a Decedent 1,200",
    );
    // 8,876 + 30,000 of gifts + 1,200.
    expect(value(line.total)).toBe(8876 + CHARITABLE_CASH + 1200);
    expect(value("form-1040.line.12e")).toBe(40076);
    // The alternative minimum tax takes the taxes back.
    expect(value("form-6251.0.line.2a_taxes_or_standard_deduction")).toBe(8876);
    expect(gap("schedule-e.1.line.41_total_income_or_loss")).toBeUndefined();
    expect(missing("schedule-a")).toEqual([]);
  });

  it("keeps the $40,000 limit over both: 39,000 + 5,300 is 40,000 on line 5e", () => {
    const { value } = itemizing([excess("real_estate_tax", 39000)]);
    expect(value(line.taxesAllowed)).toBe(40000);
  });

  it("takes no state income tax when the couple elects general sales taxes", () => {
    const { value } = itemizing(TAXES, {
      facts: [trustFact("state_local_tax", GENERAL_SALES_TAX, 1800)],
      decisions: { [ELECT_SALES_TAX]: true },
    });
    expect(value(line.stateTax)).toBe(1800);
    expect(value(line.taxes)).toBe(1800 + 6000 + 375);
  });

  it.each<[string, K1Box]>([
    ["with no kind", { box: "11", code: "B", amount: 900 }],
    ["with no amount", excess("real_estate_tax")],
  ])("waits for the trust's statement: code B %s", (_, box) => {
    const { value, gap, pending } = itemizing([{ box: "10", amount: 1200 }, box]);
    expect(pending).toContain(TRUST_K1_KEY);
    for (const id of Object.values(line)) {
      expect(value(id), id).toBeUndefined();
      expect(gap(id), id).toBeUndefined();
    }
    expect(value("form-1040.line.12e")).toBeUndefined();
  });

  it.each<[K1Box["kind"], string]>([
    ["home_mortgage_interest", "home mortgage interest"],
    ["investment_interest", "investment interest"],
    ["listed_itemized", "a deduction that is not a tax"],
    ["other", "a deduction that is not a tax"],
  ])("is a gap on lines 16 and 17 for %s, and the rest of the K-1 stands", (kind, name) => {
    const { value, gap } = itemizing([{ box: "1", amount: 1000 }, excess(kind, 900)]);
    expect(gap(line.other)).toContain(`Ash Family Trust (estate or trust K-1)`);
    expect(gap(line.total)).toContain(name);
    expect(value(line.taxes)).toBe(5300);
    expect(value("form-1040.line.11a")).toBe(451000);
  });

  it("changes nothing for a couple with the standard deduction", () => {
    const { value, files } = trustReturn({ boxes: [{ box: "10", amount: 1200 }, ...TAXES] });
    expect(files("schedule-a")).toBe(false);
    expect(value("form-1040.line.12e")).toBe(31500);
  });
});

/* cfr-26-2025::sec::s1.1411-4::f-3-v: the part of the estate tax "allocable to net investment income". */
describe("Form 8960 line 10 with a trust's estate tax", () => {
  const KEY = NET_INVESTMENT_INCOME_KEYS.additionalModifications;
  const boxes: K1Box[] = [
    { box: "1", amount: 5000 },
    { box: "10", amount: 1200 },
  ];

  it("asks for the part that belongs to investment income", () => {
    expect(itemizing(boxes).missing("form-8960")).toContain(KEY);
    // Without itemizing the estate tax is not deducted at all.
    expect(trustReturn({ boxes }).missing("form-8960")).not.toContain(KEY);
    expect(itemizing([{ box: "1", amount: 5000 }]).missing("form-8960")).not.toContain(KEY);
  });

  /* cfr-26-2025::sec::s1.1411-4::g-4-iii: an ended trust's deductions over its investment income. */
  it("asks for the part of an ended trust's excess deductions too, itemizing or not", () => {
    const ended: K1Box[] = [
      { box: "1", amount: 40000 },
      { box: "11", code: "A", amount: 10000 },
    ];
    expect(itemizing(ended).missing("form-8960")).toContain(KEY);
    expect(trustReturn({ boxes: ended }).missing("form-8960")).toContain(KEY);
    // 40,000 less the whole 10,000 is 30,000, and 3.8% of it is 1,140.
    const facts = [trustFact("investment_income", KEY, 10000)];
    const { value, missing } = trustReturn({ boxes: ended, facts });
    expect(missing("form-8960")).toEqual([]);
    expect(value("form-8960.0.line.17")).toBe(1140);
  });

  it("deducts it: 5,000 less 500 is 4,500, and 3.8% of it is 171", () => {
    const { value, missing } = itemizing(boxes, {
      facts: [
        trustFact("investment_income", KEY, 500),
        trustFact("state_local_tax", "state_local_tax.allocable_to_investment_income", 0),
      ],
    });
    expect(missing("form-8960")).toEqual([]);
    expect(value("form-8960.0.line.10")).toBe(500);
    expect(value("form-8960.0.line.17")).toBe(171);
  });
});
