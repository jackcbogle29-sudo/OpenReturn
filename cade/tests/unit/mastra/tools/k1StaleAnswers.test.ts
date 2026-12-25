/*
 * Answers that outlive the K-1 they were given for. California's amounts, the
 * credit and California's basis belong to one K-1's boxes; other answers are
 * totals over all K-1s. Each goes back to a question when a K-1 that it counts
 * is new, changed or off the return, and stays when the change cannot reach it.
 */

import {
  CA_AMT_ADJUSTMENT_KEYS,
  CA_MISC_DEDUCTION_KEYS,
  CA_PAYMENT_KEYS,
  CA_RETURN_AMOUNT_KEYS,
  caCaliforniaAmountKey,
  californiaBasisKeyOf,
  GENERAL_BUSINESS_CREDIT_KEYS,
  makeCaPassiveCarryoverKey,
  makeCaPteElectiveCreditFactKey,
  makeOtherStateTaxFactKey,
  makeSelfEmployedHealthPlanFactKey,
  NET_INVESTMENT_INCOME_KEYS,
} from "@openreturn/engine/facts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { call, clearStore, decide, store, valueOf } from "./k1ToolStore";

/* Each call evaluates the return: on a busy machine the first one takes seconds. */
vi.setConfig({ testTimeout: 60_000 });

vi.mock(
  "../../../../src/mastra/db/filings",
  async () => (await import("./k1ToolStore")).filingsStub,
);
vi.mock(
  "../../../../src/mastra/db/taxFacts",
  async () => (await import("./k1ToolStore")).taxFactsStub,
);
vi.mock(
  "../../../../src/mastra/db/aiDecisions",
  async () => (await import("./k1ToolStore")).decisionsStub,
);
vi.mock(
  "../../../../src/mastra/db/assumptions",
  async () => (await import("./k1ToolStore")).assumptionsStub,
);

const { ingestScheduleK1 } = await import("../../../../src/mastra/tools/ingest/ingestScheduleK1");
const { recordK1Holding } = await import("../../../../src/mastra/tools/entities/recordK1Holding");
const { recordTaxFacts } = await import("../../../../src/mastra/tools/core/taxFacts");
const { loadAndEvaluateScenario } = await import("../../../../src/mastra/loadScenario");
const { pendingInputs } = await import("@openreturn/engine");

interface Result {
  factKey: string;
  entityId: string;
  askAgain?: string[];
  openQuestions: { question: string; record: string }[];
  notHandled: string[];
}
const ingest = (input: object) =>
  call(ingestScheduleK1, { year: 2025, ...input }) as unknown as Promise<Result>;
const answer = (entityId: string, input: object) =>
  call(recordK1Holding, { year: 2025, entityId, ...input }) as unknown as Promise<Result>;
const state = (key: string, value: unknown, category = "state_local_tax") =>
  store.facts.unshift({ key, category, value } as never);
const holdingOf = (entityId: string) => valueOf(`k1.holding.${entityId}`);
const box = (label: string, amount: number, code?: string) => ({ box: label, code, amount });

async function evaluated() {
  const filing = { id: "filing-test", taxYear: 2025 };
  return loadAndEvaluateScenario({ userId: "owner-test", filingId: filing.id }, filing);
}
async function line(formId: string, field: string): Promise<unknown> {
  const { forms } = await evaluated();
  const result = forms.get(formId)?.fields.find((each) => each.fieldId === field)?.result;
  return result?.ok ? result.value : undefined;
}

const CALIFORNIA = {
  "decisions.scope.must_file_federal": true,
  "decisions.scope.filing_status": "married_filing_jointly",
  "decisions.scope.must_file_ca_540": true,
  "decisions.scope.ca_residency": "full_year",
  "decisions.itemize_vs_standard": "standard",
};
const TEXAS = {
  ...CALIFORNIA,
  "decisions.scope.must_file_ca_540": false,
  "decisions.scope.must_file_540nr": true,
  "decisions.scope.ca_residency": "non_resident",
};

beforeEach(() => {
  clearStore();
  decide(CALIFORNIA);
});

const trust = (...boxes: object[]) => ({
  form: "1041",
  entityName: "Ash Family Trust",
  entityEin: "00-7778880",
  boxes,
});
const ASH = "ash-family-trust";
const ASH_KEY = `k1.trust.${ASH}`;

describe("amending a K-1 or taking it off the return", () => {
  const firm = {
    form: "1120-S",
    entityName: "Elm Works",
    entityEin: "00-0008402",
    boxes: [box("1", 90000)],
  };
  const fund = {
    form: "1065",
    entityName: "Fir LP",
    entityEin: "00-0008403",
    partnership: { partnerType: "limited" },
    boxes: [box("2", 10000)],
  };
  const withheld = CA_RETURN_AMOUNT_KEYS.withholding592B;
  const pending = async () => pendingInputs(await evaluated()).pendingFacts;
  const record = (key: string, value: number, category: string) =>
    call(recordTaxFacts, {
      year: 2025,
      facts: [{ category, key, value, sourceNote: "Owner confirmed" }],
    });

  it("a separate return keeps the rental, drops payments and asks how to split the credit", async () => {
    const mine = await ingest(fund);
    await answer(mine.entityId, { owner: "taxpayer" });
    const hers = await ingest(firm);
    await answer(hers.entityId, { owner: "spouse" });
    const credit = makeCaPteElectiveCreditFactKey(hers.entityId);
    const estimated = CA_PAYMENT_KEYS.k1EstimatedTax;
    state(credit, { entityName: "Elm Works", entityId: firm.entityEin, credit: 8000 });
    state(estimated, 3000, "estimated_payments");
    state(withheld, 5250, "estimated_payments");
    decide({ "decisions.scope.filing_status": "married_filing_separately" });
    await answer(hers.entityId, { notOnReturn: "Separate returns" });
    expect([estimated, withheld].map(valueOf)).toEqual([null, null]);
    const entity = { entityName: "Elm Works", entityId: firm.entityEin };
    expect(valueOf(credit)).toEqual(entity);
    expect(await pending()).toContain(credit);
    await call(recordTaxFacts, {
      year: 2025,
      facts: [
        {
          category: "state_local_tax",
          key: credit,
          value: { ...entity, credit: 0 },
          sourceNote: "My spouse claims all the credit",
        },
      ],
    });
    expect(await pending()).not.toContain(credit);
    expect(valueOf(mine.factKey)).toBeTruthy();
    expect(await pending()).toContain(withheld);
    await record(withheld, 250, "estimated_payments");
    expect(await line("form-540", "form-540.line.73_withholding_592b_593")).toBe(250);
  });

  it("takes off only the partnership's plan when the couple files separately", async () => {
    const hers = await ingest({
      ...fund,
      boxes: [box("1", 90000), box("4a", 12000), box("13", 12000, "M"), box("14", 102000, "A")],
    });
    await answer(hers.entityId, { owner: "spouse" });
    const plan = makeSelfEmployedHealthPlanFactKey("partner");
    state(
      plan,
      {
        description: "Fir",
        establishedUnder: { kind: "partnership", factKey: hers.factKey },
        healthPremiums: 12000,
      },
      "health_coverage",
    );
    decide({ "decisions.scope.filing_status": "married_filing_separately" });
    await answer(hers.entityId, { notOnReturn: "Separate returns" });
    expect(valueOf(plan)).toBeNull();
  });

  it.each(["amend", "remove", "add"] as const)(
    "asks an itemizer again for fees when funds change (%s)",
    async (change) => {
      decide({ "decisions.itemize_vs_standard": "itemized" });
      const paper = (fee: number) => ({ ...fund, boxes: [box("5", 50000), box("13", fee, "AE")] });
      const first = await ingest(paper(40000));
      const fees = CA_MISC_DEDUCTION_KEYS.investmentFees;
      state(fees, 42000, "other");
      if (change === "remove") await answer(first.entityId, { notOnReturn: "Not mine" });
      else if (change === "amend")
        await ingest({ ...paper(4000), amendedK1: true, corrects: first.factKey });
      else await ingest({ ...paper(4000), entityName: "Ash LP", entityEin: "00-0008404" });
      expect(valueOf(fees)).toBeNull();
      expect(await pending()).toContain(fees);
      // Personal fees 2,000 plus every fund's code AE, once.
      const revised = { remove: 2000, amend: 6000, add: 46000 }[change];
      await record(fees, revised, "other");
      expect((await evaluated()).filingInfo.caInvestmentFees).toBe(revised);
      expect(await pending()).not.toContain(fees);
    },
  );

  it("asks again for the research credit's income limit when only box 1 changes", async () => {
    decide({ "decisions.scope.filing_status": "single" });
    const paper = (income: number) => ({
      ...firm,
      boxes: [box("1", income), box("13", 30000, "M")],
    });
    const first = await ingest(paper(200000));
    await answer(first.entityId, { owner: "taxpayer", materiallyParticipated: true });
    const key = GENERAL_BUSINESS_CREDIT_KEYS.k1Research(first.factKey);
    state(key, { eligibleSmallBusiness: true, attributableTaxableIncome: 200000 }, "other");
    const next = await ingest({ ...paper(20000), amendedK1: true, corrects: first.factKey });
    expect(valueOf(key)).toBeNull();
    expect(next.openQuestions.some(({ record }) => record.includes(key))).toBe(true);
    expect(await pending()).toContain(key);
  });

  it("a new K-1 from the same partnership cannot take the previous owner's California loss", async () => {
    const first = await ingest({ ...fund, boxes: [box("2", 30000)] });
    await answer(first.entityId, { owner: "taxpayer", carriedLosses: { passive: 12000 } });
    const key = makeCaPassiveCarryoverKey(first.factKey);
    state(key, 12000, "rental");
    await answer(first.entityId, { notOnReturn: "My brother's" });
    expect(valueOf(key)).toBeNull();
    const mine = await ingest({ ...fund, boxes: [box("2", 20000)] });
    expect(mine.factKey).toBe(first.factKey);
    expect(valueOf(key)).toBeNull();
  });

  it.each([CALIFORNIA, TEXAS])(
    "keeps a Form 592-B question even with the last K-1 gone",
    async (scope) => {
      decide(scope);
      const ira = await ingest({
        ...fund,
        partnership: { publiclyTraded: true },
        boxes: [box("1", 920)],
      });
      state(withheld, 5250, "estimated_payments");
      const off = await answer(ira.entityId, { notOnReturn: "My IRA's" });
      expect(off.askAgain).toContain(withheld);
      expect(await pending()).toContain(withheld);
      const resident = scope === CALIFORNIA;
      const form = resident ? "form-540" : "form-540nr";
      const total = resident
        ? "form-540.line.78_total_payments"
        : "form-540nr.2.line.88_total_payments";
      expect(await line(form, total)).toBeUndefined();
      await record(withheld, 5250, "estimated_payments");
      expect(await pending()).not.toContain(withheld);
      const field = resident
        ? "form-540.line.73_withholding_592b_593"
        : "form-540nr.2.line.83_withholding_592b_593";
      expect(await line(form, field)).toBe(5250);
    },
  );

  it("a correction via record-tax-facts reopens California's sale basis", async () => {
    const first = await ingest({ ...fund, finalK1: true, boxes: [box("1", -1000)] });
    const key = makeCaPassiveCarryoverKey(first.factKey);
    const sale = `account.k1-interests.trades.k1-${first.entityId}-1`;
    const basis = californiaBasisKeyOf(sale);
    await answer(first.entityId, {
      owner: "taxpayer",
      materiallyParticipated: false,
      allInvestmentAtRisk: true,
      partnershipBasisAtStart: 500000,
      capitalContributions: 0,
      carriedLosses: { passive: 8000 },
      disposedOfEntirely: true,
      californiaScheduleEAdjustment: 200,
      interestSales: [
        { dateAcquired: "05/01/2018", dateSold: "10/01/2025", proceeds: 505000, costBasis: 499000 },
      ],
    });
    state(key, 10000, "rental");
    state(basis, 497200, "capital_gains");
    await record(key, 4000, "rental");
    expect(valueOf(basis)).toBeNull();
    const asked = await answer(first.entityId, {});
    expect(asked.openQuestions.find(({ record }) => record.includes(basis))?.question).toMatch(
      /earlier|prior/,
    );
    state(basis, 503200, "capital_gains");
    await record(`${sale}.correct_basis`, 498000, "capital_gains");
    expect(valueOf(basis)).toBeNull();
  });
});

describe("California's answers about one K-1", () => {
  const given = { californiaInterestAdjustment: -5000, californiaCapitalGain: 20000 };
  const first = trust(box("1", 12000), box("4a", 20000));
  const asksFor = ({ openQuestions }: Result, field: string) =>
    openQuestions.some(({ record }) => record.includes(field));

  beforeEach(async () => {
    await ingest(first);
    await answer(ASH, { owner: "taxpayer", ...given });
  });

  it("come back as questions when an amended K-1 changes what they are about", async () => {
    const amended = { ...trust(box("1", 2000), box("4a", 90000)), amendedK1: true };
    const result = await ingest({ ...amended, corrects: ASH_KEY });
    expect(new Set(result.askAgain)).toEqual(
      new Set([
        `k1.holding.${ASH}.californiaInterestAdjustment`,
        `k1.holding.${ASH}.californiaCapitalGain`,
      ]),
    );
    expect(holdingOf(ASH)).toEqual({ owner: "taxpayer" });
    expect(asksFor(result, "californiaInterestAdjustment and californiaCapitalGain")).toBe(true);
  });

  it("leave the gain that an amended K-1 no longer has", async () => {
    await ingest({ ...trust(box("1", 12000)), amendedK1: true, corrects: ASH_KEY });
    expect(holdingOf(ASH)).toEqual({ owner: "taxpayer", californiaInterestAdjustment: -5000 });
  });

  it("stay when a box that they are not about changes, or the same K-1 is read again", async () => {
    const change = { ...trust(box("1", 13000)), onlyChanges: true };
    const result = await ingest(change);
    expect(result.askAgain).toEqual([`k1.holding.${ASH}.californiaInterestAdjustment`]);
    expect(holdingOf(ASH)).toEqual({ owner: "taxpayer", californiaCapitalGain: 20000 });
    expect(asksFor(result, "californiaInterestAdjustment")).toBe(true);
    expect(asksFor(result, "californiaCapitalGain")).toBe(false);

    await answer(ASH, { californiaInterestAdjustment: 0 });
    for (const again of [{ ...change }, trust(box("1", 13000), box("4a", 20000))]) {
      expect((await ingest(again)).askAgain).toBeUndefined();
    }
    expect(holdingOf(ASH)).toMatchObject({ californiaInterestAdjustment: 0 });
  });
});

describe("the credit and the sale of one K-1 on a California return", () => {
  const partnership = (amount: number, more: object = {}) => ({
    form: "1065",
    entityName: "Birch Street Partners LP",
    entityEin: "00-0008403",
    partnership: { partnerType: "limited" },
    boxes: [box("1", amount), box("5", 100)],
    ...more,
  });
  const BIRCH = "birch-street-partners-lp";
  const KEY = `k1.partnership.${BIRCH}`;
  const CREDIT = makeCaPteElectiveCreditFactKey(BIRCH);
  const credit = { entityName: "Birch", entityId: "00-0008403", credit: 3720 };

  it("the elective tax credit is asked again with another business income, and not with other interest", async () => {
    await ingest(partnership(40000));
    state(CREDIT, credit);
    const interest = { ...partnership(0), boxes: [box("5", 300)], onlyChanges: true };
    expect((await ingest(interest)).askAgain).toBeUndefined();
    const { askAgain, openQuestions } = await ingest({ ...partnership(50000), corrects: KEY });
    expect(askAgain).toEqual([CREDIT]);
    expect(valueOf(CREDIT)).toBeNull();
    expect(openQuestions.some(({ record }) => record.includes(CREDIT))).toBe(true);
  });

  it("California's basis of the sale is asked again when the income of the year is another", async () => {
    await ingest(partnership(1000, { finalK1: true }));
    const sold = await answer(BIRCH, {
      owner: "taxpayer",
      materiallyParticipated: false,
      netIncomeSource: "none",
      allInvestmentAtRisk: true,
      partnershipBasisAtStart: 19000,
      capitalContributions: 0,
      carriedLosses: {},
      disposedOfEntirely: true,
      interestSales: [
        { dateAcquired: "05/01/2018", dateSold: "10/01/2025", proceeds: 30000, costBasis: 20100 },
      ],
      californiaScheduleEAdjustment: 8000,
      californiaInterestAdjustment: 0,
    });
    expect(sold.notHandled).toEqual([]);
    const BASIS = californiaBasisKeyOf(`account.k1-interests.trades.k1-${BIRCH}-1`);
    state(BASIS, 28100, "capital_gains");
    /* A statement alone changes no amount. */
    const statement = {
      ...partnership(0),
      boxes: [],
      section199A: { qualifiedBusinessIncome: 1000 },
    };
    expect((await ingest({ ...statement, onlyChanges: true })).askAgain).toBeUndefined();
    const { askAgain } = await ingest({ ...partnership(4000, { finalK1: true }), corrects: KEY });
    expect(new Set(askAgain)).toEqual(
      new Set([`k1.holding.${BIRCH}.californiaScheduleEAdjustment`, BASIS]),
    );
    expect(valueOf(BASIS)).toBeNull();
  });

  it("California's basis of each purchase is asked again when the federal one is another", async () => {
    await ingest(partnership(1000, { finalK1: true }));
    const purchase = (dateAcquired: string, costBasis: number) => ({
      dateAcquired,
      dateSold: "10/01/2025",
      proceeds: 15000,
      costBasis,
    });
    const sales = [purchase("05/01/2018", 12000), purchase("06/01/2019", 8100)];
    const sell = (interestSales: object[]) =>
      answer(BIRCH, { owner: "taxpayer", disposedOfEntirely: true, interestSales });
    await sell(sales);
    const keys = [1, 2].map((index) =>
      californiaBasisKeyOf(`account.k1-interests.trades.k1-${BIRCH}-${index}`),
    );
    keys.forEach((key) => state(key, 14000, "capital_gains"));
    expect((await sell(sales)).askAgain).toBeUndefined();
    /* The same 20,100 in all. */
    const moved = await sell([purchase("05/01/2018", 11000), purchase("06/01/2019", 9100)]);
    expect(new Set(moved.askAgain)).toEqual(new Set(keys));
    expect(keys.map(valueOf)).toEqual([null, null]);
  });
});

describe("an answer that is a total over all K-1s", () => {
  const rental = (name: string, ein: string, amount: number, more: object = {}) => ({
    form: "1065",
    entityName: name,
    entityEin: ein,
    partnership: { partnerType: "limited" },
    boxes: [box("2", amount)],
    ...more,
  });
  const COLUMN_E = caCaliforniaAmountKey("b5");
  const INTEREST_E = caCaliforniaAmountKey("2b");
  const FORM_592B = CA_RETURN_AMOUNT_KEYS.withholding592B;

  it("column E and Form 592-B wait again for a second California rental, and column E's interest stays", async () => {
    decide(TEXAS);
    await ingest(rental("Alder Rentals LP", "00-0001071", 60000));
    state(COLUMN_E, 60000);
    state(INTEREST_E, 500);
    state(FORM_592B, 5250, "estimated_payments");
    const second = await ingest(rental("Cedar Rentals LP", "00-0001072", 90000));
    expect(new Set(second.askAgain)).toEqual(new Set([COLUMN_E, FORM_592B]));
    expect([COLUMN_E, INTEREST_E, FORM_592B].map(valueOf)).toEqual([null, 500, null]);
    expect((await evaluated()).filingInfo.missingInputs?.["schedule-ca-540nr"]).toContain(COLUMN_E);

    /* Taken off again: the total has one K-1 less. */
    state(COLUMN_E, 150000);
    const off = await answer(second.entityId, { notOnReturn: "My sister's K-1" });
    expect(off.askAgain).toEqual([COLUMN_E]);
    expect(valueOf(COLUMN_E)).toBeNull();
  });

  it("another state's tax waits for its amounts again, and the loss carried from last year leaves it", async () => {
    const NEW_YORK = makeOtherStateTaxFactKey("ny");
    const paid = {
      state: "NY",
      taxPaid: 900,
      otherStateAdjustedGrossIncome: 15000,
      items: [{ description: "Alder", californiaAmount: 15000, otherStateAmount: 15000 }],
    };
    const alder = await ingest(rental("Alder Rentals LP", "00-0001071", 15000));
    state(NEW_YORK, paid);
    state(FORM_592B, 5250, "estimated_payments");
    const carriedLosses = { basis: { netRentalRealEstateLoss: 2000 } };
    expect((await answer(alder.entityId, { carriedLosses })).askAgain).toBeUndefined();

    const { askAgain } = await ingest(rental("Cedar Rentals LP", "00-0001072", 40000));
    const amounts = ["taxPaid", "otherStateAdjustedGrossIncome", "items"];
    expect(new Set(askAgain)).toEqual(
      new Set([FORM_592B, ...amounts.map((field) => `${NEW_YORK}.${field}`)]),
    );
    expect(valueOf(NEW_YORK)).toEqual({ state: "NY" });
    expect((await evaluated()).filingInfo.missingInputs?.["schedule-s"]).toEqual([NEW_YORK]);
  });

  it("the tax that two partnerships paid to one state counts both, and a corrected K-1 asks for its own part", async () => {
    const alder = await ingest(rental("Alder Rentals LP", "00-0001071", 60000));
    const cedar = await ingest(rental("Cedar Rentals LP", "00-0001072", 40000));
    expect(cedar.openQuestions.some(({ record }) => record.includes("otherStateTaxes"))).toBe(true);
    const newYork = (taxPaid: number, incomeTaxed: number) => ({
      otherStateTaxes: [{ state: "NY", taxPaid, incomeTaxed }],
    });
    await answer(alder.entityId, newYork(3900, 60000));
    const told = await answer(cedar.entityId, newYork(2600, 40000));
    expect(told.openQuestions.some(({ record }) => record.includes("otherStateTaxes"))).toBe(false);
    const credits = async () => (await evaluated()).filingInfo.otherStateCredits;
    expect(await credits()).toMatchObject([{ state: "NY", taxPaid: 6500 }]);

    const { askAgain } = await ingest({
      ...rental("Cedar Rentals LP", "00-0001072", 50000),
      corrects: "k1.partnership.cedar-rentals-lp",
    });
    expect(askAgain).toEqual([`k1.holding.${cedar.entityId}.otherStateTaxes`]);
    expect(await credits()).toMatchObject([{ state: "NY", taxPaid: 3900 }]);
  });

  it("the trusts' minimum tax line waits for a second trust with box 12A, not for one without", async () => {
    const LINE = CA_AMT_ADJUSTMENT_KEYS.estateOrTrustBeneficiary;
    await ingest(trust(box("1", 100), box("12", 100000, "A")));
    state(LINE, 100000);
    const other = { entityName: "Elm Trust", entityEin: "00-7778881" };
    expect((await ingest({ ...trust(box("1", 50)), ...other })).askAgain).toBeUndefined();
    const third = { entityName: "Oak Trust", entityEin: "00-7778882" };
    const { askAgain } = await ingest({ ...trust(box("12", 200000, "A")), ...third });
    expect(askAgain).toEqual([LINE]);
  });

  it("Form 8960 line 5c names each business sold, and waits again for the second sale", async () => {
    decide({ ...CALIFORNIA, "decisions.scope.must_file_ca_540": false });
    state("employer.acme", { owner: "taxpayer", employerName: "Acme", box1: 400000 }, "wages");
    const KEY = NET_INVESTMENT_INCOME_KEYS.partnershipDispositionAdjustment;
    const business = (name: string, ein: string) =>
      ingest({ ...rental(name, ein, 0), boxes: [box("1", 1000)], finalK1: true });
    const sell = (entityId: string, proceeds: number, costBasis: number) =>
      answer(entityId, {
        owner: "taxpayer",
        materiallyParticipated: true,
        tradesFinancialInstruments: false,
        disposedOfEntirely: true,
        partnershipBasisAtStart: costBasis - 1000,
        capitalContributions: 0,
        interestSales: [
          { dateAcquired: "05/01/2018", dateSold: "10/01/2025", proceeds, costBasis },
        ],
      });
    const about = ({ openQuestions }: Result) =>
      openQuestions.find(({ record }) => record.includes(KEY))?.question;

    const tarn = await business("Tarn Works LLC", "00-0001073");
    expect(about(await sell(tarn.entityId, 700000, 200000))).toMatch(
      /^You worked in Tarn Works LLC/,
    );
    state(KEY, -500000, "investment_income");
    const sella = await business("Sella Tools LLC", "00-0001074");
    const second = await sell(sella.entityId, 500000, 200000);
    expect(second.askAgain).toEqual([KEY]);
    expect(valueOf(KEY)).toBeNull();
    /* Asked once, with one of the two. */
    const asked = [about(second), about(await answer(tarn.entityId, {}))].filter(Boolean);
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatch(
      /^You worked in Sella Tools LLC and Tarn Works LLC and sold your interest in each,/,
    );
  });
});

describe("a K-1 that is not the filer's", () => {
  const ira = {
    form: "1065",
    entityName: "Pipeline LP",
    entityEin: "00-4445558",
    partnership: { publiclyTraded: true },
    boxes: [box("5", 900), { box: "20", code: "AR" }],
  };
  const KEY = "k1.partnership.pipeline-lp";

  it("leaves the return with its answers, and the return is figured again", async () => {
    decide({ ...CALIFORNIA, "decisions.scope.must_file_ca_540": false });
    await ingest(trust(box("1", 12000)));
    const { entityId, notHandled } = await ingest(ira);
    expect(notHandled).toHaveLength(1);
    await answer(entityId, { owner: "taxpayer" });
    const off = await answer(entityId, { notOnReturn: "My IRA holds the units" });
    expect(off).toMatchObject({ factKey: KEY, openQuestions: [], notHandled: [] });
    expect(await line("form-1040", "form-1040.line.2b")).toBe(12000);
    expect(holdingOf(entityId)).toBeNull();
    /* The same paper again is not added with no word. */
    await expect(ingest(ira)).rejects.toThrow(/taken off the return \(My IRA holds the units\)/);
    await expect(answer(entityId, { owner: "taxpayer" })).rejects.toThrow(/No K-1 is recorded/);
  });

  it("takes the sale of its interest along", async () => {
    await ingest(trust(box("1", 12000)));
    const { entityId } = await ingest({ ...ira, boxes: [box("5", 900)] });
    await answer(entityId, {
      disposedOfEntirely: true,
      interestSales: [
        { dateAcquired: "05/01/2018", dateSold: "10/01/2025", proceeds: 300, costBasis: 100 },
      ],
    });
    await answer(entityId, { notOnReturn: "Read twice" });
    expect(valueOf("account.k1-interests.trades.k1-pipeline-lp-1")).toBeNull();
  });

  it("does not throw when its fact is a null under k1, which record-tax-facts no longer writes", async () => {
    await ingest(trust(box("1", 12000)));
    state(ASH_KEY, null, "k1");
    expect((await evaluated()).filingInfo.passThroughEntities ?? []).toEqual([]);
    const facts = [{ category: "k1", key: ASH_KEY, value: null, sourceNote: "not mine" }];
    await expect(call(recordTaxFacts, { year: 2025, facts })).rejects.toThrow(/notOnReturn/);
  });
});
