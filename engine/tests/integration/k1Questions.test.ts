import { describe, expect, it } from "vitest";
import {
  BUSINESS_INTEREST_LIMIT_KEY,
  FOREIGN_TAX_CREDIT_KEYS,
  makeInterestFactKey,
  makeK1HoldingFactKey,
  makeTaxNotCreditableKey,
  type K1Form,
} from "../../src/facts";
import { BOX_TABLES } from "../../src/federal/passThrough/items";
import { k1OpenQuestions } from "../../src/k1Questions";
import { QUIET, type FactRow, type Owner } from "../helpers/k1Answers";
import { decisionsOf, K1_PREFIX, k1Fact, own, PROFIT, read, settle } from "../helpers/k1Settle";

/*
 * Every K-1 the return waits for has a question, and answering the questions
 * ends every wait. The first cases put each box and code of each K-1 on the
 * return three times: an amount, a loss, and STMT with no amount. A box table
 * row added later is a case here at once. k1QuestionsHeader.test.ts has what a
 * K-1's header, its statements and the owner's earlier years add.
 */

const AMOUNTS = [
  ["amount", 1000],
  ["loss", -1000],
  ["stmt", undefined],
] as const;

/* Each box and code of a form, on a K-1 of its own. */
const everyBox = (form: K1Form, header: object = {}): FactRow[] =>
  BOX_TABLES[form].flatMap(({ box, code }) =>
    AMOUNTS.map(([name, amount]) =>
      k1Fact(`${box}${code ?? ""}-${name}`, form, [{ box, code, amount }], header),
    ),
  );

const FORMS: K1Form[] = ["1120-S", "1065", "8865", "1041"];

const WORKER: Owner = {
  materiallyParticipated: true,
  activelyParticipated: true,
  allInvestmentAtRisk: false,
  loanBalanceAtStart: 5000,
  carriedLosses: { passive: 400, basis: { ordinaryBusinessLoss: 300 } },
};

describe("every box and code of the K-1s", () => {
  it.each(FORMS)("an investor in California, Form %s", { timeout: 3_000_000 }, async (form) => {
    const { waits } = await settle(everyBox(form), {}, { california: true });
    expect(waits).toEqual([]);
  });

  // A foreign partnership's boxes are the partnership's.
  it.each(FORMS.filter((form) => form !== "8865"))(
    "a joint return, an owner who works there, Form %s",
    { timeout: 3_000_000 },
    async (form) => {
      const { waits } = await settle(everyBox(form), WORKER, { joint: true });
      expect(waits).toEqual([]);
    },
  );
});

describe("what other facts of the return add", () => {
  /* A passive loss from earlier years, and nothing in boxes 1 to 3 this year. */
  const carriedAlone = (carriedLosses: object, owner: Owner) =>
    settle(
      [
        k1Fact("acme", "1065", [{ box: "5", amount: 40 }]),
        {
          key: makeK1HoldingFactKey("acme"),
          category: "k1",
          value: { owner: "taxpayer", carriedLosses },
        },
      ],
      { carriedLosses: { passive: 400 }, ...owner },
      {},
    );

  it("a passive loss held back that no amount of this year places", async () => {
    const { waits, asked } = await carriedAlone({ passive: 400 }, {});
    expect(waits).toEqual([]);
    expect(asked.map(({ fields }) => fields)).toContain(
      `${makeK1HoldingFactKey("acme")} carriedLosses.passiveByItem`,
    );
  });

  it("a rental's loss held back, with no rental amount this year", async () => {
    const { waits, asked } = await carriedAlone(
      { passive: 400, passiveByItem: { netRentalRealEstateLoss: 400 } },
      { activelyParticipated: true },
    );
    expect(waits).toEqual([]);
    expect(asked.map(({ fields }) => fields.split(" ")[1])).toEqual(
      expect.arrayContaining(["activelyParticipated", "activelyParticipatedWhenLossArose"]),
    );
  });

  it("a foreign partnership's interest next to a Form 1099-INT", async () => {
    const interest = {
      key: makeInterestFactKey("bank"),
      category: "interest",
      value: { payerName: "Bank", box1: 20 },
    };
    const k1 = k1Fact("acme", "8865", [{ box: "5", amount: 40 }]);
    const { waits, asked } = await settle([interest, k1], {}, {});
    expect(waits).toEqual([]);
    expect(asked.map(({ fields }) => fields)).toContain(
      "pass_through.foreign_partnership_1099_overlap whole_fact",
    );
  });

  it("the limit on business interest, for an owner who is no small business", async () => {
    const limit = {
      key: BUSINESS_INTEREST_LIMIT_KEY,
      category: "other",
      value: {
        averageAnnualGrossReceipts: 90_000_000,
        taxShelter: false,
        partnershipCarryforwards: [{ k1Key: `${K1_PREFIX["1065"]}acme`, amount: 700 }],
      },
    };
    const k1s = [
      k1Fact("acme", "1065", PROFIT),
      k1Fact("ridge", "1065", [...PROFIT, { box: "13", code: "K", amount: 90 }]),
    ];
    const { waits, asked } = await settle([limit, ...k1s], {}, {});
    expect(waits).toEqual([]);
    const limits = asked.filter(({ fields }) => fields.startsWith(BUSINESS_INTEREST_LIMIT_KEY));
    expect(limits.map(({ question }) => question)).toEqual([
      expect.stringContaining("carried business interest of this partnership"),
      expect.stringContaining("apply to every partnership and S corporation"),
    ]);
  });

  it("a spouse's K-1 on a separate return", () => {
    const facts = [
      k1Fact("spouses", "1065", PROFIT),
      { key: makeK1HoldingFactKey("spouses"), category: "k1", value: { owner: "spouse" } },
    ];
    const answers = { facts, decisions: decisionsOf({ separate: true }) };
    const { filingInfo, pending } = read(answers);
    const open = k1OpenQuestions({ filingInfo, facts, pendingFacts: [...pending] });
    expect(open.map(({ entityId, questions }) => [entityId, questions[0].fields])).toEqual([
      ["spouses", ["owner"]],
    ]);
  });

  /* 10,000 on January 1 and 40 of interest; the sale is recorded with 45,000, what the interest cost. */
  it("a sale whose basis is not the K-1's own", () => {
    const sale = "account.apex.trades.acme";
    const holding = {
      ...QUIET,
      partialDisposal: undefined,
      disposedOfEntirely: true,
      partnershipBasisAtStart: 10000,
      gainOnDisposition: -11000,
      dispositionSaleKeys: [sale],
    };
    const facts = [
      k1Fact("acme", "1065", [{ box: "5", amount: 40 }], { finalK1: true }),
      { key: makeK1HoldingFactKey("acme"), category: "k1", value: holding },
      {
        key: sale,
        category: "investment_income",
        value: { tradeId: "acme", dateSold: "06/30/2025", proceeds: 34000, costBasis: 45000 },
      },
    ];
    const { filingInfo, pending } = read({ facts, decisions: decisionsOf({}) });
    expect([...pending]).toContain(makeK1HoldingFactKey("acme"));
    const [open] = k1OpenQuestions({ filingInfo, facts, pendingFacts: [...pending] });
    expect(open.questions.map(({ question }) => question)).toEqual([
      expect.stringMatching(/tax basis of \$45,000.* gives \$10,040\. Which one is right\?/),
    ]);
  });

  /* The Schedule K-3 question of a K-1 with $6,000 in box 6a, $300 in box 5 and $900 in box 21. */
  const k3Question = (row: object, more: object = {}) => {
    const boxes = [
      { box: "5", amount: 300 },
      { box: "6a", amount: 6000 },
      { box: "21", amount: 900 },
    ];
    const scheduleK3 = {
      foreignIncome: [{ country: "France", ...row }],
      totalGrossIncome: 50000,
      otherParts: false,
      ...more,
    };
    const facts = [k1Fact("acme", "1065", boxes, { scheduleK3Attached: true, scheduleK3 })];
    const { filingInfo, pending } = read({ facts: [...own, ...facts], decisions: decisionsOf({}) });
    const open = k1OpenQuestions({ filingInfo, facts, pendingFacts: [...pending] });
    return open
      .flatMap(({ questions }) => questions)
      .filter(({ fields }) => fields.includes("scheduleK3"))
      .map(({ question }) => question);
  };

  it("a Schedule K-3 that shows more than the K-1's own boxes", () => {
    const [question, ...others] = k3Question({
      interest: 500,
      ordinaryDividends: 41200,
      foreignTax: 1000,
    });
    expect(others).toEqual([]);
    expect(question).toContain(
      "$500 of interest (the K-1 has $300), $41,200 of dividends (the K-1 has $6,000) and $1,000 of foreign tax (the K-1 has $900)",
    );
    const inside = { interest: 300, ordinaryDividends: 2000, qualifiedDividends: 4001 };
    expect(k3Question({ ...inside, foreignTax: 900 })).toEqual([]);
    expect(k3Question({ ordinaryDividends: 41200 }, { comparedWithK1: true })).toEqual([]);
  });

  /* $900 of tax is above the $300 that needs no Form 1116 (1116/creditable.ts). */
  it("foreign tax on a Schedule K-3 that is not all allowed for the credit", async () => {
    const [someTax, amount] = [
      FOREIGN_TAX_CREDIT_KEYS.someTaxNotCreditable,
      makeTaxNotCreditableKey(`${K1_PREFIX["1065"]}acme`),
    ];
    const k1 = k1Fact("acme", "1065", [{ box: "21", amount: 900 }]);
    const askedOf = async (...facts: FactRow[]) => {
      const { waits, asked } = await settle([k1, ...facts], {}, {});
      expect(waits).toEqual([]);
      return asked.map(({ fields }) => fields);
    };
    expect(await askedOf()).toContain(`${someTax} whole_fact`);
    const yes = await askedOf({ key: someTax, category: "foreign", value: true });
    expect(yes).toContain(`${amount} whole_fact`);
    expect(yes).not.toContain(`${someTax} whole_fact`);
  });

  it("a K-1 the engine cannot read", () => {
    const facts = [
      { ...k1Fact("broken", "1065", PROFIT), value: { form: "1065", entityName: "Broken Co." } },
    ];
    const { filingInfo, pending } = read({ facts, decisions: decisionsOf({}) });
    const open = k1OpenQuestions({ filingInfo, facts, pendingFacts: [...pending] });
    expect(open.map(({ entityId, questions }) => [entityId, questions[0].fields])).toEqual([
      ["broken", ["whole_fact"]],
    ]);
  });
});
