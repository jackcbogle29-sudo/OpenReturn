import { describe, expect, it } from "vitest";
import {
  BUSINESS_LOSS_LIMIT_KEYS,
  CA_AMT_ADJUSTMENT_KEYS,
  CA_BUSINESS_LOSS_LIMIT_KEYS,
  CA_DISREGARDED_ENTITY_CREDIT_KEYS,
  makeCaPteElectiveCreditFactKey,
  makeK1HoldingFactKey,
  RENTAL_KEYS,
  type K1Box,
  type K1HoldingFactValue,
} from "../../src/facts";
import { k1OpenQuestions } from "../../src/k1Questions";
import type { FactRow, Owner } from "../helpers/k1Answers";
import { decisionsOf, k1Fact, own, read, settle, type Return } from "../helpers/k1Settle";

/*
 * The questions about a fund, and about a gain of a business. The return does not wait
 * for most of them: each is asked where the answer moves a line, and nowhere else,
 * because it costs the user a turn.
 */

const FUND: K1Box[] = [
  { box: "1", amount: 60000 },
  { box: "5", amount: 8000 },
  { box: "6a", amount: 3000 },
];
const LIMITED = { partnerType: "limited" };
const RENTAL = k1Fact("rental", "1065", [{ box: "2", amount: -50000 }], LIMITED);

const answers = (id: string, value: K1HoldingFactValue): FactRow => ({
  key: makeK1HoldingFactKey(id),
  category: "k1",
  value,
});

/* The K-1s that were asked for this field, each once. */
async function askedFor(field: string, k1s: FactRow[], owner: Owner = {}, on: Return = {}) {
  const { waits, asked } = await settle(k1s, owner, on);
  expect(waits).toEqual([]);
  return asked.filter(({ fields }) => fields.split(" ")[1] === field).map(({ id }) => id);
}

describe("whether a fund trades for its owners' account", () => {
  const askedTrader = (k1s: FactRow[], owner?: Owner) =>
    askedFor("tradesFinancialInstruments", k1s, owner);
  const fund = (boxes = FUND, more: object = {}) =>
    k1Fact("fund", "1065", boxes, { ...LIMITED, ...more });
  const LOSS = [{ box: "1", amount: -60000 }, ...FUND.slice(1)];

  it("asks of a fund with a loss, which a trader's owner may deduct", async () => {
    expect(await askedTrader([fund(LOSS)])).toEqual(["fund"]);
  });

  it("asks of a fund with income only next to a passive loss or investment interest", async () => {
    expect(await askedTrader([fund()])).toEqual([]);
    expect(await askedTrader([fund(), RENTAL])).toEqual(["fund"]);
    const marginInterest: FactRow = {
      key: "investment_interest.expense_paid",
      category: "investment_income",
      value: 30000,
    };
    expect(await askedTrader([fund(), marginInterest])).toEqual(["fund"]);
  });

  /*
   * A trading business can report its whole gain in box 1 under section 475.
   * With $500,000 wages, the tax on $60,000 of investment income is $2,280.
   */
  it("asks an active owner about trading even with no separate trading box", async () => {
    expect(
      await askedTrader([fund([{ box: "1", amount: 60000 }])], { materiallyParticipated: true }),
    ).toEqual(["fund"]);
  });

  it("does not ask about work in a nonexistent business for a rental's carried loss", async () => {
    const rental = k1Fact("units", "1065", [{ box: "2", amount: 6000 }], LIMITED);
    const held = answers("units", {
      owner: "taxpayer",
      carriedLosses: { passive: 3000 },
      realEstateProfessional: false,
    });
    expect(await askedFor("materiallyParticipated", [rental, held])).toEqual([]);
  });

  it("does not ask of a business: its owner works there, it has no portfolio income, or its units are traded", async () => {
    expect(await askedTrader([fund(LOSS)], { materiallyParticipated: true })).toEqual([]);
    expect(await askedTrader([fund([{ box: "1", amount: -60000 }])])).toEqual([]);
    expect(await askedTrader([fund(LOSS, { publiclyTraded: true })])).toEqual([]);
  });
});

/* The California K-1 has a gain that only the statement names on the lines for other income (ca-565-sched-k1-inst-2025::sec::line-11b-and-line-11c-total-other-income-and-total-other-loss::b01). */
describe("California's amount of the capital gains", () => {
  const textFor = async (form: "1065" | "1120-S", boxes: K1Box[]) => {
    const { waits, asked } = await settle([k1Fact("fund", form, boxes)], {}, { california: true });
    expect(waits).toEqual([]);
    return asked.find(({ fields }) => fields.includes("californiaCapitalGain"))!.question;
  };
  const gain = (box: string, code: string): K1Box => ({
    box,
    code,
    amount: 50000,
    kind: "long_term_gain",
  });

  it("names the gain in box 11, which is on neither line 8 nor line 9", async () => {
    const text = await textFor("1065", [{ box: "9a", amount: 20000 }, gain("11", "ZZ")]);
    expect(text).toContain(
      "column (d) of lines 8 and 9, capital gains, and of line 11a, 11b or 11c, the capital gain in box 11 code ZZ of the federal K-1.",
    );
    expect(await textFor("1065", [gain("20", "ZZ")])).toContain("and of line 20c, ");
    expect(await textFor("1120-S", [gain("10", "ZZ")])).toContain(
      "lines 7 and 8, capital gains, and of line 10a or 10b, the capital gain in box 10 code ZZ",
    );
  });

  it("names no other line for boxes 8 and 9a", async () => {
    expect(await textFor("1065", [{ box: "9a", amount: 20000 }])).toContain(
      "column (d) of lines 8 and 9, capital gains.",
    );
  });

  /* Column (d) is California's own amount: a 0 takes the gain off the California return. */
  it("is the federal amount, not 0, when nothing is different", async () => {
    const nineA = { box: "9a", amount: 20000 };
    expect(await textFor("1065", [nineA])).toContain(
      "nothing is different, the answer is the federal amount.",
    );
    expect(await textFor("1065", [nineA, { box: "5", amount: 900 }])).toContain(
      "nothing is different, column (d) is the federal amount, and the rest is 0.",
    );
  });
});

describe("whether the owner works in a business that has a capital gain alone", () => {
  const askedWork = (k1: FactRow, on?: Return) => askedFor("materiallyParticipated", [k1], {}, on);
  const GAIN = [{ box: "8a", amount: 900000 }];
  const partner = (partnerType: string) =>
    k1Fact("shop", "1065", [{ box: "9a", amount: 900000 }], { partnerType });

  it("asks a shareholder and a general partner: such a gain can be free of the net investment income tax", async () => {
    expect(await askedWork(k1Fact("shop", "1120-S", GAIN))).toEqual(["shop"]);
    expect(await askedWork(partner("general"))).toEqual(["shop"]);
    expect(
      await askedFor("businessCapitalGain", [k1Fact("shop", "1120-S", GAIN)], {
        materiallyParticipated: true,
      }),
    ).toEqual(["shop"]);
  });

  // Form 1065 item G combines limited partners with other LLC members.
  it("does not assume item G or public trading rules out material participation", async () => {
    expect(await askedWork(partner("limited"))).toEqual(["shop"]);
    expect(
      await askedWork(
        k1Fact("units", "1065", [{ box: "9a", amount: 900000 }], {
          ...LIMITED,
          publiclyTraded: true,
        }),
      ),
    ).toEqual(["units"]);
    expect(await askedWork(k1Fact("bank", "1065", [{ box: "5", amount: 2000 }], LIMITED))).toEqual(
      [],
    );
  });
});

describe("a gain that makes room for a business loss above the yearly limit", () => {
  const works = { materiallyParticipated: true, stockBasisAtStart: 900000 };
  const TOTAL = BUSINESS_LOSS_LIMIT_KEYS.businessCapitalGain;

  /* The K-1 of a business the owner works in answers for itself first. */
  it("asks for the total once no K-1's own answer can give it", () => {
    const holding = (id: string, value: K1HoldingFactValue) =>
      answers(id, {
        owner: "taxpayer",
        allInvestmentAtRisk: true,
        capitalContributions: 0,
        stockAcquiredAs: "purchased",
        loanBalanceAtStart: 0,
        newLoans: 0,
        carriedLosses: {},
        ...value,
      });
    const openWith = (goodwill: K1HoldingFactValue) => {
      const facts = [
        ...own,
        k1Fact("mill", "1120-S", [{ box: "1", amount: -800000 }]),
        holding("mill", works),
        k1Fact("fund", "1065", [{ box: "9a", amount: 20000 }], LIMITED),
        holding("fund", { materiallyParticipated: false, tradesFinancialInstruments: false }),
        k1Fact("shop", "1120-S", [{ box: "8a", amount: 90000 }]),
        holding("shop", { ...works, tradesFinancialInstruments: false, ...goodwill }),
      ];
      const { filingInfo, pending } = read({ facts, decisions: decisionsOf({}) });
      expect(filingInfo.mustFile?.["form-461"]?.value).toBe(true);
      return k1OpenQuestions({ filingInfo, facts, pendingFacts: [...pending] })
        .flatMap(({ questions }) => questions)
        .map(({ factKey, fields }) => (fields[0] === "whole_fact" ? factKey : fields[0]));
    };
    expect(openWith({ tradesFinancialInstruments: undefined })).toContain(
      "tradesFinancialInstruments",
    );
    expect(openWith({})).toEqual(["businessCapitalGain"]);
    expect(openWith({ businessCapitalGain: 0 })).toEqual([TOTAL]);
    expect(openWith({ businessCapitalGain: 90000 })).toEqual([]);
  });

  it("asks about trading when Form 461 alone can count a fund's capital gain", async () => {
    const mill = k1Fact("mill", "1120-S", [{ box: "1", amount: -800000 }]);
    const fund = k1Fact("portfolio", "1065", [{ box: "9a", amount: 20000 }], LIMITED);
    const known = answers("mill", {
      ...works,
      owner: "taxpayer",
      tradesFinancialInstruments: false,
      allInvestmentAtRisk: true,
      carriedLosses: {},
    });
    expect(await askedFor("tradesFinancialInstruments", [mill, known, fund])).toContain(
      "portfolio",
    );
    const stated: FactRow = { key: TOTAL, category: "other", value: 0 };
    expect(await askedFor("tradesFinancialInstruments", [mill, known, fund, stated])).not.toContain(
      "portfolio",
    );
  });

  it("asks what FTB 3461 waits for: California's gain, and the loss carried from 2024", async () => {
    const k1 = k1Fact("shop", "1120-S", [
      { box: "1", amount: -800000 },
      { box: "8a", amount: 90000 },
    ]);
    const owner = { ...works, businessCapitalGain: 90000, californiaCapitalGain: 95000 };
    const california = { california: true };
    const asked = async (k1s: FactRow[]) => {
      const run = await settle(k1s, owner, california);
      expect(run.waits).toEqual([]);
      return run.asked.map(({ fields }) => fields.split(" ")[0]);
    };
    const keys = await asked([k1]);
    expect(keys).toEqual(
      expect.arrayContaining([
        CA_BUSINESS_LOSS_LIMIT_KEYS.businessCapitalGain,
        CA_BUSINESS_LOSS_LIMIT_KEYS.priorYearCarryover,
      ]),
    );
    expect(keys).not.toContain(CA_BUSINESS_LOSS_LIMIT_KEYS.priorYearAdjustmentsIncluded);
    const carried: FactRow = {
      key: CA_BUSINESS_LOSS_LIMIT_KEYS.priorYearCarryover,
      category: "other",
      value: 5000,
    };
    expect(await asked([k1, carried])).toContain(
      CA_BUSINESS_LOSS_LIMIT_KEYS.priorYearAdjustmentsIncluded,
    );
  });
});

describe("what the lines of other forms ask about a fund", () => {
  /* A trading fund's codes A and C are not a passive activity's: lines 8 and 13b, not line 11. */
  it("counts a trading fund with the businesses the owner works in, for California's minimum tax", () => {
    const textWhen = (trades: boolean, line: "postDepreciation" | "passiveActivities") => {
      const facts = [
        ...own,
        k1Fact("fund", "1065", [{ box: "17", code: "A", amount: 60 }], LIMITED),
        answers("fund", { tradesFinancialInstruments: trades, materiallyParticipated: false }),
      ];
      const { filingInfo } = read({ facts, decisions: decisionsOf({ california: true }) });
      /* Schedule P waits for its lines on a return that files it. */
      const pendingFacts = [CA_AMT_ADJUSTMENT_KEYS[line]];
      const open = k1OpenQuestions({ filingInfo, facts, pendingFacts });
      return open
        .flatMap(({ questions }) => questions)
        .find(({ factKey }) => factKey === pendingFacts[0])?.question;
    };
    expect(textWhen(true, "postDepreciation")).toContain(
      "every business you work in and every fund that trades, with",
    );
    expect(textWhen(false, "passiveActivities")).toContain(
      "every business you do not work in, with",
    );
  });

  it("asks Schedule E line A for royalties alone", async () => {
    const royalties = k1Fact("fund", "1065", [{ box: "7", amount: 4000 }], LIMITED);
    const { waits, asked } = await settle([royalties], {}, {});
    expect(waits).toEqual([]);
    const keys = asked.map(({ fields }) => fields.split(" ")[0]);
    expect(keys).toContain(RENTAL_KEYS.paymentsRequire1099);
  });
});

it("asks once for the California tax on a disregarded LLC that passed through a credit", () => {
  const facts = [
    ...own,
    k1Fact("mill", "1120-S", [{ box: "1", amount: 10000 }]),
    answers("mill", { owner: "taxpayer", materiallyParticipated: true }),
    {
      key: makeCaPteElectiveCreditFactKey("mill"),
      category: "state_local_tax",
      value: {
        entityName: "Test Mill",
        entityId: "00-0000666",
        credit: 930,
        throughDisregardedSmllc: true,
      },
    },
  ];
  const { filingInfo, pending } = read({ facts, decisions: decisionsOf({ california: true }) });
  const key = CA_DISREGARDED_ENTITY_CREDIT_KEYS.taxOnIncome;
  expect(pending.has(key)).toBe(true);
  const open = k1OpenQuestions({ filingInfo, facts, pendingFacts: [...pending] })
    .flatMap((group) => group.questions)
    .filter((question) => question.factKey === key);
  expect(open).toHaveLength(1);
  expect(open[0]?.question).toContain("LLC");
});
