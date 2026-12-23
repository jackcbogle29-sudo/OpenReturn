import { setImmediate } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import {
  BUSINESS_INTEREST_LIMIT_KEY,
  isK1FactKey,
  k1EntityIdOf,
  makeInterestFactKey,
  makeK1HoldingFactKey,
  makeW2FactKey,
  type K1Box,
  type K1FactValue,
  type K1Form,
} from "../../src/facts";
import { BOX_TABLES } from "../../src/federal/passThrough/items";
import { resolveFilingInfo } from "../../src/filingInfo";
import { k1OpenQuestions } from "../../src/k1Questions";
import { answer, QUIET, type Answers, type FactRow, type Owner } from "../helpers/k1Answers";

/*
 * Every K-1 the return waits for has a question, and answering the questions
 * ends every wait. The first cases put each box and code of each K-1 on the
 * return three times: an amount, a loss, and STMT with no amount. A box table
 * row added later is a case here at once. The others are what a K-1's header,
 * its statements and the owner's earlier years add.
 *
 * The return is the filing info alone: every form lists there what it waits for
 * (tests/integration/requiredInputs.test.ts), and evaluating the lines of a
 * return with hundreds of K-1s takes minutes.
 */

const PREFIX: Record<K1Form, string> = {
  "1065": "k1.partnership.",
  "8865": "k1.foreign_partnership.",
  "1120-S": "k1.s_corporation.",
  "1041": "k1.trust.",
};

const own: FactRow[] = [
  {
    key: makeW2FactKey("acme"),
    category: "wages",
    value: { owner: "taxpayer", employerName: "Acme", employerEin: "00-0004101", box1: 500000 },
  },
];

const DECISIONS = {
  "decisions.scope.must_file_federal": true,
  "decisions.scope.has_digital_assets": false,
  "decisions.scope.has_foreign_financial_account": false,
  "decisions.scope.has_foreign_trust": false,
  "decisions.scope.must_file_8997": false,
  "decisions.itemize_vs_standard": "standard",
};

interface Return {
  joint?: boolean;
  separate?: boolean;
  california?: boolean;
  /* A nonresident of California with income there: Form 540NR. */
  nonresident?: boolean;
  itemizes?: boolean;
}

const decisionsOf = ({ joint, separate, california, nonresident, itemizes }: Return) =>
  Object.entries({
    ...DECISIONS,
    "decisions.scope.filing_status": joint
      ? "married_filing_jointly"
      : separate
        ? "married_filing_separately"
        : "single",
    "decisions.scope.must_file_ca_540": california === true,
    "decisions.scope.must_file_540nr": nonresident === true,
    "decisions.itemize_vs_standard": itemizes ? "itemized" : "standard",
    "decisions.scope.ca_residency": california ? "full_year" : "non_resident",
  }).map(([decisionKey, decision]) => ({ decisionKey, decision }));

/* The fact keys the return waits for: each filing form's own list. */
function read({ facts, decisions }: Answers) {
  const filingInfo = resolveFilingInfo({ facts, decisions });
  const pending = Object.entries(filingInfo.missingInputs ?? {})
    .filter(([formId]) => filingInfo.mustFile?.[formId]?.value === true)
    .flatMap(([, keys]) => keys)
    .filter((key) => !key.startsWith("decisions."));
  return { filingInfo, pending: new Set(pending) };
}

/*
 * What K-1s add to the return but is no question about a K-1: a document to
 * attach, the credits that a low income opens, and the other answers of a form
 * that a K-1 amount files: the foreign tax credit (Form 1116), investment
 * interest (Form 4952), an itemizer's taxes on investment income (Form 8960 line
 * 9b) and Schedule E Part I. Other skills of Cade ask those.
 */
const NOT_ABOUT_A_K1 =
  /^(attachment|eic|ca_eitc|dependent_care|elderly_or_disabled|identity|foreign_tax_credit|prior_year|investment_interest|rental)\.|^state_local_tax\.allocable_to_investment_income$/;

/* A name from the code, or a part of a question that is missing. */
const NOT_PLAIN = /_|undefined|NaN|\[object|\.\.|: ;| {2}/;

/* Asks and answers until no K-1 waits; what still waits after a round that changed nothing. */
async function settle(k1s: FactRow[], owner: Owner, situation: Return) {
  const answers: Answers = { facts: [...own, ...k1s], decisions: decisionsOf(situation) };
  const before = read({
    ...answers,
    facts: answers.facts.filter(({ key }) => !isK1FactKey(key)),
  }).pending;
  const asked: Array<{ id: string; fields: string; question: string }> = [];
  for (;;) {
    // Vitest's worker reports between turns of the event loop; these rounds are long.
    await setImmediate();
    const { filingInfo, pending } = read(answers);
    const waits = [...pending].filter((key) => !before.has(key) && !NOT_ABOUT_A_K1.test(key));
    const open = k1OpenQuestions({ filingInfo, facts: answers.facts, pendingFacts: [...pending] });
    /* A K-1 with nothing open is done: the next round reads only the others. */
    const busy = [...open.map(({ entityId }) => entityId), ...waits];
    answers.facts = answers.facts.filter(
      ({ key }) => !isK1FactKey(key) || busy.some((id) => id.endsWith(k1EntityIdOf(key)!)),
    );
    const fresh = open.flatMap(({ entityId, questions }) =>
      questions.map((question) => ({ entityId, question })),
    );
    if (fresh.length === 0) return { waits, asked, open, facts: answers.facts };
    for (const { entityId, question } of fresh) {
      const line = {
        id: entityId,
        fields: `${question.factKey} ${question.fields.join()}`,
        question: question.question,
      };
      if (NOT_PLAIN.test(line.question))
        return { waits: [`not plain: ${line.question}`], asked, open, facts: answers.facts };
      const again = asked.some(({ id, question }) => id === line.id && question === line.question);
      if (again)
        return { waits: [`asked twice: ${line.fields}`], asked, open, facts: answers.facts };
      asked.push(line);
      answer(answers, entityId, question, owner);
    }
  }
}

const k1Fact = (id: string, form: K1Form, boxes: K1Box[], more: object = {}): FactRow => ({
  key: `${PREFIX[form]}${id}`,
  category: "k1",
  value: { form, entityName: `${id} Co.`, entityEin: "00-0001065", boxes, ...more } as K1FactValue,
});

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
/* 11,000 of basis at the start and a loss of 1,000: the 10,000 of the recorded sale (k1Answers.ts). */
const SELLER: Owner = {
  disposedOfEntirely: true,
  carriedLosses: { passive: 500 },
  partnershipBasisAtStart: 11000,
  stockBasisAtStart: 11000,
};

describe("every box and code of the K-1s", () => {
  it.each(FORMS)("an investor in California, Form %s", { timeout: 300_000 }, async (form) => {
    const { waits } = await settle(everyBox(form), {}, { california: true });
    expect(waits).toEqual([]);
  });

  // A foreign partnership's boxes are the partnership's.
  it.each(FORMS.filter((form) => form !== "8865"))(
    "a joint return, an owner who works there, Form %s",
    { timeout: 300_000 },
    async (form) => {
      const { waits } = await settle(everyBox(form), WORKER, { joint: true });
      expect(waits).toEqual([]);
    },
  );
});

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

const PROFIT: K1Box[] = [{ box: "1", amount: 1000 }];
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
    asks: ["partialDisposal"],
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
      "ca_withholding.form_592b",
    ],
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
      "business_loss_limit.business_capital_gain",
    ],
  },
  {
    name: "a trust's alternative minimum tax item in California",
    form: "1041",
    boxes: [
      { box: "1", amount: 40 },
      { box: "12", code: "A", amount: 90000 },
    ],
    on: { california: true },
    asks: ["ca_amt.adjustment.estate_or_trust_beneficiary"],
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
  it.each(CASES)("$name", async ({ form, boxes, header, owner = {}, on = {}, asks }) => {
    const { waits, asked } = await settle([k1Fact("acme", form, boxes, header)], owner, on);
    expect(waits).toEqual([]);
    /* The field, or the key of a fact of its own. */
    const names = asked
      .map(({ fields }) => fields.split(" "))
      .map(([key, field]) => (field === "whole_fact" && !asks.includes(field) ? key : field));
    expect(names).toEqual(expect.arrayContaining(asks));
  });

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
        partnershipCarryforwards: [{ k1Key: `${PREFIX["1065"]}acme`, amount: 700 }],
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
