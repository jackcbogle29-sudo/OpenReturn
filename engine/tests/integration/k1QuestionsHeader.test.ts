import { describe, expect, it } from "vitest";
import type { K1Box, K1Form } from "../../src/facts";
import type { Owner } from "../helpers/k1Answers";
import { k1Fact, PROFIT, settle, type Return } from "../helpers/k1Settle";

/*
 * The questions that a K-1's header, its statements and the owner's earlier years
 * add (k1Questions.test.ts has every box and code).
 */

interface Case {
  name: string;
  form: K1Form;
  boxes: K1Box[];
  header?: object;
  owner?: Owner;
  on?: Return;
  /* The fields that must be asked for, among the others. */
  asks: string[];
}

/* 11,000 of basis at the start and a loss of 1,000: the 10,000 of the recorded sale (k1Answers.ts). */
const SELLER: Owner = {
  disposedOfEntirely: true,
  carriedLosses: { passive: 500 },
  partnershipBasisAtStart: 11000,
  stockBasisAtStart: 11000,
};

const LOSS: K1Box[] = [{ box: "1", amount: -1000 }];
const STATEMENT_199A = {
  qualifiedBusinessIncome: 1000,
  w2Wages: 0,
  qualifiedPropertyUbia: 0,
  specifiedService: false,
};

const CASES: Case[] = [
  {
    name: "all of the stock sold",
    form: "1120-S",
    boxes: LOSS,
    header: { finalK1: true, sharesAtStart: 100, sharesAtEnd: 0 },
    owner: SELLER,
    asks: [
      "disposedOfEntirely",
      "disposedToSpouse",
      "paidOverTime",
      "gainOnDisposition,dispositionSaleKeys",
    ],
  },
  {
    name: "the stock given to a spouse",
    form: "1120-S",
    boxes: LOSS,
    header: { sharesAtStart: 100, sharesAtEnd: 0 },
    owner: { ...SELLER, disposedToSpouse: true },
    on: { joint: true },
    asks: ["disposedToSpouse"],
  },
  {
    name: "a part of the stock sold",
    form: "1120-S",
    boxes: LOSS,
    header: { sharesAtStart: 100, sharesAtEnd: 60 },
    asks: ["partialDisposal", "gainOnDisposition,dispositionSaleKeys"],
  },
  {
    name: "a partnership interest sold",
    form: "1065",
    boxes: LOSS,
    header: { decreasedBySale: true, finalK1: true },
    owner: SELLER,
    asks: ["disposedOfEntirely", "paidOverTime", "gainOnDisposition,dispositionSaleKeys"],
  },
  {
    name: "stock got in another way, and loans on item I",
    form: "1120-S",
    boxes: [...LOSS, { box: "16", code: "E", amount: 500 }],
    header: { loansAtStart: 5000, loansAtEnd: 4500 },
    owner: { stockAcquiredAs: "other" },
    asks: ["stockAcquiredAs", "stockBasis.stockAcquiredDescription", "stockBasis.loans"],
  },
  {
    name: "one column of item K1",
    form: "1065",
    boxes: LOSS,
    header: { liabilitiesAtEnd: { recourse: 100 } },
    asks: ["liabilities", "partnershipBasisAtStart"],
  },
  ...(["1065", "8865", "1120-S"] as const).map((form) => ({
    name: `a Schedule K-3 that nobody has read, Form ${form}`,
    form,
    boxes: [form === "1120-S" ? { box: "4", amount: 40 } : { box: "5", amount: 40 }],
    header: { scheduleK3Attached: true },
    asks: ["scheduleK3"],
  })),
  {
    name: "a Schedule K-3 with more dividends than the K-1",
    form: "1065",
    boxes: [
      { box: "6a", amount: 6000 },
      { box: "21", amount: 900 },
    ],
    header: {
      scheduleK3Attached: true,
      scheduleK3: {
        foreignIncome: [{ country: "France", ordinaryDividends: 41200, foreignTax: 900 }],
        otherParts: false,
      },
    },
    asks: ["scheduleK3"],
  },
  {
    name: "a passive loss held back last year",
    form: "1065",
    boxes: PROFIT,
    header: { section199A: STATEMENT_199A },
    owner: { carriedLosses: { passive: 400 } },
    asks: ["carriedLosses", "carriedPassiveQualifiedBusinessLoss"],
  },
  {
    name: "units of a publicly traded partnership with a loss held back last year",
    form: "1065",
    boxes: PROFIT,
    // Such a partnership's statement prints its qualified PTP income and no QBI.
    header: { publiclyTraded: true, section199A: { qualifiedPtpIncome: 1000 } },
    owner: { carriedLosses: { passive: 400 } },
    asks: ["carriedLosses", "carriedPassiveQualifiedBusinessLoss"],
  },
  {
    name: "a business and a rental with a passive loss held back last year",
    form: "1065",
    boxes: [...PROFIT, { box: "2", amount: 500 }],
    owner: { activelyParticipated: true, carriedLosses: { passive: 400 } },
    asks: ["realEstateProfessional", "carriedLosses"],
  },
  {
    name: "a basis loss from last year that is qualified business income",
    form: "1120-S",
    boxes: PROFIT,
    header: { section199A: STATEMENT_199A },
    owner: {
      materiallyParticipated: true,
      carriedLosses: { basis: { ordinaryBusinessLoss: 300 } },
    },
    asks: ["carriedLosses", "carriedQualifiedBusinessLoss"],
  },
  {
    name: "a section 199A statement read in part",
    form: "1120-S",
    boxes: PROFIT,
    header: { section199A: { qualifiedBusinessIncome: 1000 } },
    asks: ["section199A"],
  },
  {
    name: "property sold, by a business and a rental",
    form: "1065",
    boxes: [...PROFIT, { box: "2", amount: 500 }, { box: "10", amount: 90 }],
    asks: ["boxes.kind", "whole_fact"],
  },
  {
    name: "property sold, by a rental with a loss",
    form: "1065",
    boxes: [
      { box: "2", amount: -1000 },
      { box: "10", amount: 9000 },
    ],
    asks: ["realEstateProfessional", "activelyParticipated", "netIncomeSource", "carriedLosses"],
  },
  {
    name: "property sold, by a business the owner works in, and nothing else",
    form: "1120-S",
    boxes: [{ box: "9", amount: 900 }],
    owner: { materiallyParticipated: true },
    asks: ["materiallyParticipated", "boxes.kind", "carriedLosses"],
  },
  {
    name: "a fund whose statement calls a line trading",
    form: "1065",
    boxes: [{ box: "13", code: "ZZ", kind: "trading", amount: 900 }],
    owner: { tradesFinancialInstruments: true },
    asks: ["tradesFinancialInstruments"],
  },
  {
    name: "a section 1256 loss, and bond premium on Schedule A",
    form: "1065",
    boxes: [
      { box: "5", amount: 9000 },
      { box: "11", code: "C", amount: -4000 },
      { box: "13", code: "L", kind: "listed_itemized", amount: 700 },
    ],
    on: { itemizes: true },
    asks: [
      "capital_gains.form_6781_loss_carryback",
      "investment_income.niit_additional_modifications",
    ],
  },
  {
    name: "a business the owner worked in, sold",
    form: "1120-S",
    boxes: PROFIT,
    header: { finalK1: true, sharesAtStart: 100, sharesAtEnd: 0 },
    owner: { ...SELLER, materiallyParticipated: true },
    asks: ["investment_income.niit_partnership_disposition_adjustment"],
  },
  {
    name: "a fund with nothing in boxes 1 to 3, sold",
    form: "1065",
    boxes: [{ box: "5", amount: 20 }],
    header: { finalK1: true },
    owner: { disposedOfEntirely: true },
    asks: ["carriedLosses", "paidOverTime"],
  },
  {
    name: "a California resident's business",
    form: "1120-S",
    boxes: PROFIT,
    on: { california: true },
    asks: [
      "californiaScheduleEAdjustment",
      "ca_pte_elective_credit.acme",
      "prior_year.ca_pte_elective_credit_carryover",
      "prior_year.ca_pte_elective_credit_carryover_through_smllc",
      "otherStateTaxes",
      "ca_withholding.form_592b",
    ],
  },
  {
    name: "a Californian's partnership interest, sold",
    form: "1065",
    boxes: LOSS,
    header: { finalK1: true },
    owner: SELLER,
    on: { california: true },
    asks: ["account.k1-interests.trades.acme-interest.california_basis"],
  },
  {
    name: "a Texan's rental in California",
    form: "1065",
    boxes: [
      { box: "2", amount: 20000 },
      { box: "5", amount: 500 },
    ],
    on: { nonresident: true },
    asks: ["ca_540nr.california_amount.b5", "ca_540nr.california_amount.2b"],
  },
  /* Schedule D has a net section 1231 gain, and Schedule 1 line 4 only its ordinary part. */
  {
    name: "a Texan's gain on business property in California",
    form: "1065",
    boxes: [{ box: "10", amount: 20000 }],
    on: { nonresident: true },
    asks: ["ca_540nr.california_amount.7a", "ca_540nr.california_amount.b4"],
  },
  {
    name: "a Texan's capital loss from a trust that ended",
    form: "1041",
    boxes: [{ box: "11", code: "D", amount: 4000 }],
    on: { nonresident: true },
    asks: ["ca_540nr.california_amount.7a"],
  },
  {
    name: "a section 1231 loss, and a statement with no line for it",
    form: "1120-S",
    boxes: [
      { box: "1", amount: 120000 },
      { box: "9", amount: -15000 },
    ],
    header: { section199A: STATEMENT_199A },
    owner: { materiallyParticipated: true },
    asks: ["section199A"],
  },
  {
    name: "a business loss above the yearly limit, next to a capital gain and a rental",
    form: "1120-S",
    boxes: [
      { box: "1", amount: -500000 },
      { box: "2", amount: 4000 },
      { box: "8a", amount: 50000 },
    ],
    owner: {
      materiallyParticipated: true,
      activelyParticipated: true,
      stockBasisAtStart: 900000,
    },
    asks: [
      "business_loss_limit.k1_rental_trade_or_business.acme",
      /* Of an owner who works there it is asked once, for Forms 461 and 8960. */
      "businessCapitalGain",
    ],
  },
  {
    name: "a partnership that closed and paid nothing",
    form: "1065",
    boxes: [{ box: "5", amount: 40 }],
    header: { finalK1: true },
    owner: { partnershipBasisAtStart: 0 },
    asks: ["disposedOfEntirely", "partnershipBasisAtStart"],
  },
  {
    name: "section 1061 information next to a long-term gain",
    form: "1065",
    boxes: [
      { box: "9a", amount: 9000 },
      { box: "20", code: "AM" },
    ],
    asks: ["receivedForServices"],
  },
  {
    name: "a trading fund",
    form: "1065",
    boxes: [...LOSS, { box: "9a", amount: 900 }],
    owner: { tradesFinancialInstruments: true },
    asks: ["tradesFinancialInstruments", "materiallyParticipated"],
  },
];

describe("what the K-1's header, its statements and earlier years add", () => {
  /* An answer that recorded the section 1231 line alone, over the statement read before. */
  it("asks for the section 199A statement again when only a part of it is on file", async () => {
    const boxes = [
      { box: "1", amount: 120000 },
      { box: "9", amount: -15000 },
      { box: "17", code: "V" },
    ];
    const header = { section199A: { section1231Income: -15000 } };
    const owner = { materiallyParticipated: true };
    const { waits, asked } = await settle([k1Fact("acme", "1120-S", boxes, header)], owner, {});
    expect(waits).toEqual([]);
    const fields = asked.map((each) => each.fields.split(" ")[1]);
    expect(fields).toContain("section199A");
    // Its box has no total to give.
    expect(fields).not.toContain("boxes.amount");
  });

  it.each(CASES)("$name", async ({ form, boxes, header, owner = {}, on = {}, asks }) => {
    const { waits, asked } = await settle([k1Fact("acme", form, boxes, header)], owner, on);
    expect(waits).toEqual([]);
    /* The field, or the key of a fact of its own. */
    const names = asked
      .map(({ fields }) => fields.split(" "))
      .map(([key, field]) => (field === "whole_fact" && !asks.includes(field) ? key : field));
    expect(names).toEqual(expect.arrayContaining(asks));
  });
});
