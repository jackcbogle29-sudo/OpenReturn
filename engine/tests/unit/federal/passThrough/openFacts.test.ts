import { describe, expect, it } from "vitest";
import type {
  K1Box,
  K1FactValue,
  K1Form,
  K1HoldingFactValue,
} from "../../../../src/facts/index.js";
import { form8582K1Activities } from "../../../../src/federal/passThrough/form8582Rows.js";
import {
  passThroughEntitiesOnReturn,
  type PassThroughEntity,
} from "../../../../src/federal/passThrough/items.js";
import { applyLossLimits, type LimitContext } from "../../../../src/federal/passThrough/limits.js";
import { openFactsOf } from "../../../../src/federal/passThrough/openFacts.js";
import { routeEntities } from "../../../../src/federal/passThrough/routing.js";

const KEY_OF: Record<K1Form, string> = {
  "1065": "k1.partnership.fund",
  "8865": "k1.foreign_partnership.fund",
  "1120-S": "k1.s_corporation.fund",
  "1041": "k1.trust.fund",
};
const HOLDING_KEY = "k1.holding.fund";

const CONTEXT: LimitContext = {
  filingStatus: "single",
  otherBusinessLosses: { scheduleCLosses: 0, rentalLosses: 0, unknownKeys: [] },
  passiveRentals: { part4: [], part5: [], waitingKeys: [] },
};

/* Every limit and stage is answered, so only the fact under test can leave the K-1 open. */
const OWNER: K1HoldingFactValue = {
  owner: "taxpayer",
  materiallyParticipated: true,
  realEstateProfessional: false,
  netIncomeSource: "none",
  allInvestmentAtRisk: true,
  stockBasisAtStart: 80000,
  partnershipBasisAtStart: 80000,
  foreignLiabilitiesAtStart: {},
  foreignLiabilitiesAtEnd: {},
};

type Row = { key: string; value: unknown; category: string };

/* The sale of an interest; a stated basis is its own fact when the statement gives none. */
function sale(id: string, proceeds: number, costBasis?: number, more: object = {}): Row {
  return {
    category: "investment_income",
    key: `account.private.trades.${id}`,
    value: {
      tradeId: id,
      description: "Fund interest",
      dateSold: "06/30/2025",
      proceeds,
      costBasis,
      ...more,
    },
  };
}

function entity(
  form: K1Form,
  boxes: K1Box[],
  holding: K1HoldingFactValue = OWNER,
  others: Row[] = [],
): PassThroughEntity {
  const k1 = { form, entityName: "Emond Fund", entityEin: "00-0001065", boxes } as K1FactValue;
  const facts: Row[] = [
    { category: "k1", key: KEY_OF[form], value: k1 },
    { category: "k1", key: HOLDING_KEY, value: holding },
    ...others,
  ];
  return passThroughEntitiesOnReturn(facts, false).entities[0];
}

const routed = (entry: PassThroughEntity) => routeEntities([entry], CONTEXT)[0];

describe("a box printed STMT with no amount (irs-1120sk1-inst-2025::sec::specific-instructions::b03)", () => {
  it.each<[K1Form, string, string | undefined]>([
    ["1065", "1", undefined],
    ["1065", "5", undefined],
    ["1065", "9a", undefined],
    ["1065", "13", "A"],
    ["1065", "14", "A"],
    ["1065", "14", "B"],
    ["1065", "15", "H"],
    ["1065", "18", "A"],
    ["1065", "18", "C"],
    ["1065", "19", "A"],
    ["1065", "20", "F"],
    ["1065", "20", "G"],
    ["1065", "21", undefined],
    ["8865", "8", undefined],
    ["1120-S", "12", "C"],
    ["1120-S", "16", "A"],
    ["1120-S", "17", "E"],
    ["1041", "1", undefined],
    ["1041", "11", "A"],
    ["1041", "12", "A"],
    ["1041", "14", "B"],
    ["1041", "14", "H"],
  ])("Form %s box %s code %s: the K-1 waits on its own key", (form, box, code) => {
    expect(routed(entity(form, [{ box, code }]))).toMatchObject({
      kind: "waiting",
      factKeys: [KEY_OF[form]],
    });
  });

  it.each<[K1Form, string, string]>([
    ["1065", "20", "V"],
    ["1065", "20", "AA"],
    ["1065", "20", "AG"],
    ["1065", "20", "Y"],
    ["1065", "15", "J"],
    ["1065", "20", "A"],
    ["1065", "20", "B"],
    ["1120-S", "17", "A"],
    ["1120-S", "17", "B"],
    ["1120-S", "17", "U"],
    ["1120-S", "17", "AJ"],
  ])("Form %s box %s code %s: no line needs the amount, so the K-1 goes on", (form, box, code) => {
    expect(routed(entity(form, [{ box, code }])).kind).toBe("routed");
  });

  it("lets a trust's K-1 through once its box 14 code ZZ is no amount for the return", () => {
    const boxes: K1Box[] = [
      { box: "1", amount: 900 },
      { box: "14", code: "ZZ" },
    ];
    expect(routed(entity("1041", boxes))).toMatchObject({ kind: "waiting" });
    const read: K1Box[] = [boxes[0], { ...boxes[1], kind: "information" }];
    expect(routed(entity("1041", read)).kind).toBe("routed");
  });

  /* The kind is one text about the business and the owner's answer another: the line and box 1 must agree. */
  it("waits while a line is called trading and the owner has not said that the fund is a trader", () => {
    const boxes: K1Box[] = [
      { box: "1", amount: -20000 },
      { box: "11", code: "ZZ", kind: "trading", amount: 30000 },
    ];
    for (const tradesFinancialInstruments of [undefined, false]) {
      const fund = entity("1065", boxes, { ...OWNER, tradesFinancialInstruments });
      expect(routed(fund)).toMatchObject({ kind: "waiting", factKeys: [HOLDING_KEY] });
    }
    const trader = entity("1065", boxes, { ...OWNER, tradesFinancialInstruments: true });
    expect(routed(trader).kind).toBe("routed");
  });

  it("asks an S corporation shareholder for a box 16 distribution through the Form 7203 answers", () => {
    expect(routed(entity("1120-S", [{ box: "16", code: "D" }]))).toMatchObject({
      kind: "waiting",
      factKeys: ["stock_basis.k1.s_corporation.fund"],
    });
  });

  it("stays a gap that names the item when it has no route", () => {
    const entry = routed(entity("1065", [{ box: "13", code: "J" }, { box: "5" }]));
    expect(entry.kind).toBe("unsupported");
    if (entry.kind === "unsupported") expect(entry.reasons.join(" ")).toContain("box 13 code J");
  });

  it("holds Form 8582 open for the other K-1s: the missing amount may free their losses", () => {
    const passive = { ...OWNER, materiallyParticipated: false };
    const loss = {
      ...entity("1065", [{ box: "1", amount: -5000 }], passive),
      key: "k1.partnership.loss",
    };
    const open = entity("1065", [{ box: "1" }], passive);
    expect(form8582K1Activities([loss, open], CONTEXT)).toMatchObject({ settled: false });
  });
});

describe("an entire interest disposed of (irs-8582-inst-2025::sec::reporting-an-entire-disposition-on-form-4797-or::b01)", () => {
  const sold = (answers: K1HoldingFactValue): K1HoldingFactValue => ({
    ...OWNER,
    disposedOfEntirely: true,
    ...answers,
  });
  const interest: K1Box[] = [{ box: "5", amount: 100 }];
  const partner = (answers: K1HoldingFactValue, others: Row[] = []) =>
    openFactsOf(entity("1065", interest, sold(answers), others));
  const lotA = "account.private.trades.a";
  const lotB = "account.private.trades.b";

  it("waits for the gain, for a fund with no business item too", () => {
    expect(partner({})).toEqual([HOLDING_KEY]);
    expect(partner({ gainOnDisposition: 0 })).toEqual([]);
  });

  it("waits until the holding names a recorded sale with that gain", () => {
    const gain = { gainOnDisposition: 50000 };
    expect(partner(gain, [sale("a", 130000, 80000)])).toEqual([HOLDING_KEY]);
    expect(partner({ ...gain, dispositionSaleKeys: [lotA] })).toEqual([HOLDING_KEY]);
    expect(partner({ ...gain, dispositionSaleKeys: [lotA] }, [sale("a", 130000, 80000)])).toEqual(
      [],
    );
    expect(partner({ ...gain, dispositionSaleKeys: [lotA] }, [sale("a", 130000, 90000)])).toEqual([
      HOLDING_KEY,
    ]);
  });

  it("asks for the sale behind a stated gain though the holding does not say the interest ended", () => {
    const answers = { ...OWNER, gainOnDisposition: 500 };
    expect(openFactsOf(entity("1065", interest, answers))).toEqual([HOLDING_KEY]);
  });

  it("adds up the rows of an interest bought at different times, each once", () => {
    const answers = { gainOnDisposition: 50000, dispositionSaleKeys: [lotA, lotB, lotA] };
    const lots = [sale("a", 100000, 60000), sale("b", 30000, 20000)];
    expect(partner(answers, lots)).toEqual([]);
    expect(partner(answers, lots.slice(0, 1))).toEqual([HOLDING_KEY]);
  });

  it("counts the column (g) adjustment and a basis the taxpayer states", () => {
    const answers = { gainOnDisposition: -7000, dispositionSaleKeys: [lotA] };
    // A broker's $10,000 basis that leaves out $4,000 of K-1 income: 7,000 − 10,000 − 4,000.
    const adjusted = sale("a", 7000, 10000, { adjustmentCode: "B", adjustmentAmount: -4000 });
    expect(partner(answers, [adjusted])).toEqual([]);
    const stated = { category: "capital_gains", key: `${lotA}.reported_basis`, value: 14000 };
    expect(partner(answers, [sale("a", 7000)])).toEqual([HOLDING_KEY]);
    expect(partner(answers, [sale("a", 7000), stated])).toEqual([]);
  });

  it("asks a shareholder who disposed of all of the stock, but not one whose spouse received it", () => {
    const shareholder = (answers: K1HoldingFactValue) =>
      openFactsOf(entity("1120-S", [{ box: "4", amount: 100 }], sold(answers)));
    expect(shareholder({})).toEqual([HOLDING_KEY]);
    expect(shareholder({ disposedToSpouse: true })).toEqual([]);
    expect(shareholder({ gainOnDisposition: 0 })).toEqual([]);
  });

  it("asks a beneficiary of a trust that ended nothing", () => {
    expect(openFactsOf(entity("1041", [{ box: "1", amount: 100 }], sold({})))).toEqual([]);
  });

  it("stops the K-1 before the first limit", () => {
    const [limited] = applyLossLimits([entity("1065", interest, sold({}))], CONTEXT);
    expect(limited).toMatchObject({ kind: "waiting", factKeys: [HOLDING_KEY] });
  });
});
