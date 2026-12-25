import { expect, it } from "vitest";
import {
  makeK1HoldingFactKey,
  type K1Box,
  type K1Form,
  type K1HoldingFactValue,
} from "../../src/facts/index.js";
import { passThroughEntitiesOnReturn } from "../../src/federal/passThrough/items.js";
import { BASIS_RULES } from "../../src/k1Questions/basisRules.js";
import { BUSINESS_GAIN_RULES } from "../../src/k1Questions/businessGainRules.js";
import { OWNER_RULES } from "../../src/k1Questions/ownerRules.js";
import { PAPER_RULES } from "../../src/k1Questions/paperRules.js";
import { RETURN_RULES } from "../../src/k1Questions/returnRules.js";
import type { K1Case, QuestionRule } from "../../src/k1Questions/rule.js";
import { ENDED_RULES, SALE_RULES } from "../../src/k1Questions/saleRules.js";
import { k1Fact } from "../helpers/k1Settle.js";

/*
 * The all-box integration sweep finds waits without a question. Here there
 * are no waits at all. Omit answers whose absence can silently change a
 * number, and give every rule that asks ahead of a wait a positive control.
 * The list of expected fields is independent of the rules. Removing one
 * or making it depend on a pending fact must fail the test.
 */
function situation(
  boxes: K1Box[],
  holding: K1HoldingFactValue = {},
  header: object = {},
  form: K1Form = "1065",
): K1Case {
  const rows = [
    k1Fact("fund", form, boxes, header),
    { key: makeK1HoldingFactKey("fund"), category: "k1", value: holding },
  ];
  const [entity] = passThroughEntitiesOnReturn(rows, true).entities;
  return {
    entity,
    holding,
    onReturn: [{ entity, holding }],
    california: true,
    joint: true,
    waits: () => false,
    formWaits: () => false,
    files: () => true,
    limits: {},
    businessCapitalGain: 0,
    k1MayOweNiit: true,
    valueOf: () => undefined,
  };
}

it("asks for every answer needed before a form can see that it is missing", () => {
  const loss = [{ box: "1", amount: -5000 }];
  const income = [{ box: "1", amount: 8000 }];
  const gain = [{ box: "9a", amount: 1000 }];
  const answers = [
    situation([{ box: "1" }]),
    situation([{ box: "13", code: "ZZ", amount: 40 }]),
    situation([
      { box: "10", amount: 500 },
      { box: "9c", amount: 1200 },
    ]),
    situation([{ box: "20", code: "Z" }]),
    situation(income, {}, { scheduleK3Attached: true }),
    situation(
      [{ box: "5", amount: 300 }],
      {},
      {
        scheduleK3Attached: true,
        scheduleK3: {
          foreignIncome: [{ country: "France", interest: 500 }],
          totalGrossIncome: 50000,
          otherParts: false,
        },
      },
    ),
    situation(income, { materiallyParticipated: true }),
    situation([{ box: "13", code: "ZZ", amount: 40, kind: "trading" }], {
      tradesFinancialInstruments: false,
    }),
    situation(income),
    situation(gain, { materiallyParticipated: true, tradesFinancialInstruments: false }),
    situation(gain, { materiallyParticipated: false, tradesFinancialInstruments: false }),
    situation(loss),
    situation(loss, {}, {}, "1120-S"),
    situation(
      income,
      { carriedLosses: { passive: 500 } },
      { section199A: { businessName: "Fund", qualifiedBusinessIncome: 8000 } },
    ),
    situation([{ box: "13", code: "K", amount: 200 }]),
    situation(income, {}, { finalK1: true }),
    situation(income, { disposedOfEntirely: true }),
    situation(
      loss,
      { partialDisposal: { date: "2025-06-30", basisAtStart: 1000, distributions: 0 } },
      { sharesAtStart: 100, sharesAtEnd: 60 },
      "1120-S",
    ),
  ];
  const rules: QuestionRule[] = [
    ...PAPER_RULES,
    ...ENDED_RULES,
    ...OWNER_RULES,
    ...SALE_RULES,
    ...BASIS_RULES,
    ...RETURN_RULES,
    ...BUSINESS_GAIN_RULES,
  ].filter((rule) => rule.always);
  const expected = [
    "boxes.amount",
    "boxes.kind",
    "boxes.kind",
    "section199A",
    "scheduleK3",
    "scheduleK3",
    "tradesFinancialInstruments",
    "tradesFinancialInstruments",
    "materiallyParticipated",
    "businessCapitalGain",
    "capitalContributions",
    "stockAcquiredAs",
    "loanBalanceAtStart,newLoans",
    "carriedLosses",
    "carriedPassiveQualifiedBusinessLoss",
    "section163j.negativeExpenseCarriedIn",
    "disposedOfEntirely",
    "paidOverTime",
    "gainOnDisposition,dispositionSaleKeys",
    "otherStateTaxes",
    "whole_fact",
    "whole_fact",
    "whole_fact",
  ];
  expect(rules.map((rule) => rule.fields.join()).sort()).toEqual(expected.sort());
  const missed = rules.filter((rule) => !answers.some((k1) => rule.open(k1)));
  expect(missed.map((rule) => rule.fields.join())).toEqual([]);
});
