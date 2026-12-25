/*
 * The Form 1099-S tools on a real app.db (a temp file) and the engine: from the
 * boxes and the answers of the scenarios theodrin and alivia, the tools write
 * the facts those scenarios hold, and the return gives their amounts.
 */

import { pendingInputs, readyToFile } from "@openreturn/engine";
import { caCaliforniaAmountKey, makeBusinessPropertySaleFactKey } from "@openreturn/engine/facts";
import { loadScenario } from "@openreturn/engine/scenarios";
import { setTimeout as sleep } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import { callTool, evaluate, factsOf, filingOf, lineOf, type Filing } from "./scenarioFiling";

const { recordTaxFacts } = await import("../../src/mastra/tools/core/taxFacts");
const { ingest1099S } = await import("../../src/mastra/tools/ingest/ingest1099S");
const { recordRealEstateSale } =
  await import("../../src/mastra/tools/entities/recordRealEstateSale");
const { takeBackRealEstateSale } =
  await import("../../src/mastra/tools/entities/takeBackRealEstateSale");

const SALE_FACT = /\.1099s\.|^real_estate_sale\.|^business_property_sale\..*-(building|land)$/;

/*
 * A scenario before its forms and its sales, and the facts that the tools must
 * write. `decided`: decisions that differ; `without`: more facts to leave out.
 */
async function untold(
  name: string,
  userId: string,
  { decided = {}, without }: { decided?: Record<string, unknown>; without?: RegExp } = {},
) {
  const scenario = await loadScenario(name);
  const decisions = scenario.decisions.map((row) => ({
    ...row,
    decision: decided[row.decisionKey] ?? row.decision,
  }));
  const facts = scenario.facts.filter(
    ({ key }) => !SALE_FACT.test(key) && without?.test(key) !== true,
  );
  const written = scenario.facts.filter(({ key }) => SALE_FACT.test(key));
  const expected = new Map(written.map(({ key, value }) => [key, value as object]));
  return { filing: await filingOf({ ...scenario, facts, decisions }, userId), expected };
}

interface Form {
  factKey: string;
  saleId: string;
  salesTakenBack: string[];
}
interface Sale {
  saleId: string;
  factKeys: string[];
  adjustedBasis: number;
  stillNeeded: string[];
  needsCpa: string[];
}
/* Two writes of one key in one millisecond have no order. */
const call = async <Output>(tool: { execute?: unknown }, filing: Filing, input: object) => {
  await sleep(5);
  return callTool<Output>(tool, filing, input);
};
const ingest = (filing: Filing, form: object) => call<Form>(ingest1099S, filing, form);
const sell = (filing: Filing, sale: object) => call<Sale>(recordRealEstateSale, filing, sale);

const isReady = async (filing: Filing) => readyToFile(pendingInputs(await evaluate(filing)));

const NO_COSTS = {
  ownedWithLateSpouse: false,
  buyingCosts: [],
  improvements: [],
  basisReductions: [],
  depreciation: 0,
};

/* theodrin: a rental sold for $600,000 (README.md there). */
const RENTAL_FORM = {
  filer: { name: "San Joaquin Escrow Co", tin: "00-0006742" },
  box1: "2025-08-08",
  box2: 600_000,
  box3: "612 Sycamore Avenue, Fresno, CA 93728",
};
const RENTAL_SALE = {
  ...NO_COSTS,
  description: "612 Sycamore Avenue, Fresno, CA",
  use: "rental",
  rentalId: "612-sycamore-avenue",
  buyer: "unrelated",
  personalUseBefore: false,
  howAcquired: "bought",
  dateAcquired: "2014-02-10",
  dateSold: "2025-08-08",
  startingBasis: 320_000,
  sellingExpenses: [{ what: "commission and escrow", amount: 36_000 }],
  depreciation: 100_000,
  rentalOrBusiness: { landCost: 80_000, landValue: 1, buildingValue: 2 },
};

/* A widow's home: bought for 300,000, worth 1,500,000 when her husband died, sold for 1,550,000 less 80,000. */
const WIDOWS_HOME = {
  ...NO_COSTS,
  description: "4 Oak Street, Austin, TX",
  use: "main_home",
  buyer: "unrelated",
  howAcquired: "bought",
  dateAcquired: "1995-03-01",
  dateSold: "2025-07-18",
  sellersPrice: 1_550_000,
  startingBasis: 300_000,
  sellingExpenses: [{ what: "commission", amount: 80_000 }],
  ownedWithLateSpouse: true,
};

/* Two properties told or sold together: nothing takes the place of the first in silence. */
const LOT = {
  ...NO_COSTS,
  use: "investment",
  buyer: "unrelated",
  personalUseBefore: false,
  howAcquired: "bought",
  dateAcquired: "2012-03-01",
  dateSold: "2025-07-18",
  sellingExpenses: [],
};
const gainOf = async (filing: Filing) => lineOf(await evaluate(filing), "form-1040.line.7a");

/* Each sale evaluates the return twice. */
const SLOW = { timeout: 60_000 };

describe("theodrin's rental", SLOW, () => {
  it("gives the scenario's facts and its tax", async () => {
    const { filing, expected } = await untold("theodrin", "rental");
    const form = await ingest(filing, RENTAL_FORM);
    const sale = await sell(filing, { ...RENTAL_SALE, form1099SKey: form.factKey });
    expect(sale).toMatchObject({ saleId: form.saleId, stillNeeded: [], needsCpa: [] });
    const facts = await factsOf(filing);
    for (const [key, value] of expected) expect(facts.get(key), key).toMatchObject(value);

    const scenario = await evaluate(filing);
    expect(lineOf(scenario, "form-1040.line.24")).toBe(104_409);
    expect(lineOf(scenario, "form-540.line.64_total_tax")).toBe(46_268);
    expect(await isReady(filing)).toBe(true);
  });

  it("asks for the sale again when a corrected copy changes its price", async () => {
    const { filing } = await untold("theodrin", "corrected");
    const first = await ingest(filing, RENTAL_FORM);
    await sell(filing, { ...RENTAL_SALE, form1099SKey: first.factKey });
    const copy = { ...RENTAL_FORM, box2: 630_000 };
    await expect(ingest(filing, copy)).rejects.toThrow(`corrects: "${first.factKey}"`);
    const corrected = await ingest(filing, { ...copy, corrects: first.factKey });
    expect(corrected).toMatchObject({
      factKey: first.factKey,
      saleId: first.saleId,
      salesTakenBack: [first.saleId],
    });
    expect(await isReady(filing)).toBe(false);

    const again = await sell(filing, {
      ...RENTAL_SALE,
      form1099SKey: corrected.factKey,
      rentalOrBusiness: { ...RENTAL_SALE.rentalOrBusiness, californiaDepreciation: 90_000 },
    });
    expect((await factsOf(filing)).get(again.factKeys[0] ?? "")).toMatchObject({
      grossSalesPrice: 420_000,
      californiaDepreciationAllowed: 90_000,
    });
    expect(await isReady(filing)).toBe(true);
  });

  it("releases the carried rental losses after the whole property is sold at a loss", async () => {
    const { filing } = await untold("theodrin", "overall-loss");
    // 200,000 less 12,000 is under the basis of 220,000.
    const sellingExpenses = [{ what: "commission and escrow", amount: 12_000 }];
    const loss = { ...RENTAL_SALE, sellersPrice: 200_000, sellingExpenses };
    const { needsCpa, stillNeeded } = await sell(filing, loss);
    expect(stillNeeded).toEqual([]);
    expect(needsCpa).toEqual([]);
    const result = await evaluate(filing);
    // 200,000 wages - 32,000 on the sale - 5,000 current loss - 20,000 carried.
    expect(lineOf(result, "form-1040.line.11a")).toBe(143_000);
    expect(lineOf(result, "form-540.line.17_ca_agi")).toBe(143_000);
    expect(lineOf(result, "form-1040.line.24")).toBe(23_387);
    expect(lineOf(result, "form-540.line.64_total_tax")).toBe(9_054);
    expect(readyToFile(pendingInputs(result))).toBe(true);
  });

  it("says what a sale recorded as a home leaves open on the rental", async () => {
    const { filing } = await untold("theodrin", "rental-then-land");
    const form = await ingest(filing, RENTAL_FORM);
    const { rentalId: _id, rentalOrBusiness: _parts, ...sale } = RENTAL_SALE;
    const { stillNeeded } = await sell(filing, {
      ...sale,
      use: "investment",
      rentalLossesNotAllowed: false,
      form1099SKey: form.factKey,
    });
    expect(stillNeeded).toEqual([expect.stringContaining("disposedOfEntirely false")]);
    const pending = pendingInputs(await evaluate(filing)).pendingFacts;
    expect(pending).toEqual([makeBusinessPropertySaleFactKey("612-sycamore-avenue")]);
  });
});

describe("a widow's home", SLOW, () => {
  const taxed = async (userId: string, diedOn: string, communityProperty: boolean) => {
    const { filing } = await untold("theodrin", userId, { without: /^(rental|ca_passive)\./ });
    const isRecent = diedOn > "2023-07-18";
    const sale = await sell(filing, {
      ...WIDOWS_HOME,
      lateSpouse: { diedOn, communityProperty, valueAtDeath: 1_500_000 },
      mainHome: {
        ownershipTestMet: true,
        useTestMet: true,
        excludedGainOnAnotherHomeWithinTwoYears: false,
        nonqualifiedUseAfter2008: false,
        survivingSpouseWithinTwoYears: isRecent,
        ...(isRecent ? { lateSpouseMetTests: true } : {}),
      },
    });
    expect(sale).toMatchObject({ stillNeeded: [], needsCpa: [] });
    const gain = lineOf(await evaluate(filing), "schedule-d.1.line.16_combined_gain_loss") ?? 0;
    return [sale.adjustedBasis, gain];
  };

  it("has no taxable gain in community property, and half of the old basis elsewhere", async () => {
    expect(await taxed("community", "2024-02-10", true)).toEqual([1_500_000, 0]);
    // 1,470,000 less 900,000 is a gain of 570,000: 500,000 of it is excluded, or 250,000 after 2 years.
    expect(await taxed("half-each", "2024-02-10", false)).toEqual([900_000, 70_000]);
    expect(await taxed("long-ago", "2009-02-10", false)).toEqual([900_000, 320_000]);
  });
});

describe("two properties", SLOW, () => {
  it("on one form are two sales, when the tool's own sentence is followed", async () => {
    const { filing } = await untold("alivia", "two-lots");
    const { factKey, saleId } = await ingest(filing, {
      filer: { name: "Quail Bend Title Co" },
      box1: "2025-07-18",
      box2: 800_000,
      box3: "Lot 9 Pine Road, Austin, TX 78701",
    });
    const lot = { ...LOT, form1099SKey: factKey, formAlsoCovers: "another_property" };
    const lot9 = { ...lot, description: "Lot 9 Pine Road", sellersPrice: 500_000 };
    const first = await sell(filing, { ...lot9, startingBasis: 200_000 });
    expect(first.saleId).toBe(saleId);
    expect(first.stillNeeded.at(-1)).toBe(
      "The sale of the other property on the form is not recorded: record it with the same form1099SKey, no saleId, its own address and sellersPrice, formAlsoCovers another_property and differentProperty true.",
    );
    const lot10 = { ...lot, description: "Lot 10 Pine Road", sellersPrice: 300_000 };
    const other = { ...lot10, startingBasis: 100_000, differentProperty: true };
    await expect(sell(filing, { ...other, saleId })).rejects.toThrow(/leave out saleId/);
    const second = await sell(filing, other);
    expect(second).toMatchObject({ saleId: `${saleId}-lot-10-pine-road`, stillNeeded: [] });
    expect(await gainOf(filing)).toBe(500_000);
    expect(await isReady(filing)).toBe(true);
  });

  it("one of them a rental: the wait for the other needs no CPA", async () => {
    const { filing } = await untold("theodrin", "rental-and-home");
    const { factKey } = await ingest(filing, { ...RENTAL_FORM, box2: 900_000 });
    const onForm = { form1099SKey: factKey, formAlsoCovers: "another_property" };
    const rental = await sell(filing, { ...RENTAL_SALE, ...onForm, sellersPrice: 600_000 });
    expect(rental.stillNeeded).toEqual([
      expect.stringContaining("$300,000 less than box 2"),
      expect.stringContaining("the other property on the form is not recorded"),
    ]);
    expect(rental.needsCpa).toEqual([]);
    const cabin = await sell(filing, {
      ...LOT,
      ...onForm,
      description: "614 Sycamore Avenue",
      dateSold: RENTAL_SALE.dateSold,
      sellersPrice: 300_000,
      startingBasis: 250_000,
      differentProperty: true,
    });
    expect(cabin).toMatchObject({ stillNeeded: [], needsCpa: [] });
    expect(await isReady(filing)).toBe(true);
  });

  it("told before any form are two sales", async () => {
    const { filing } = await untold("alivia", "two-units");
    const unit = (number: number, sellersPrice: number) => ({
      ...LOT,
      description: `500 Bay Street, Unit ${number}, Austin, TX`,
      sellersPrice,
      startingBasis: 200_000,
    });
    await sell(filing, unit(5, 300_000));
    await expect(sell(filing, unit(6, 350_000))).rejects.toThrow(
      /saleId 500-bay-street-unit-5 .*differentProperty true/,
    );
    await sell(filing, { ...unit(6, 350_000), differentProperty: true });
    expect(await gainOf(filing)).toBe(250_000);
    expect(await isReady(filing)).toBe(true);
  });
});

/* alivia: a couple's home, and her half of an inherited lot whose form shows the whole price. */
const HOME_FORM = {
  filer: { name: "Sutter Pines Title Company", tin: "00-0006733" },
  box1: "2025-04-25",
  box2: 1_610_000,
  box3: "2368 Larkspur Lane, San Mateo, CA 94403",
  box6: 2350,
};
const HOME_SALE = {
  description: "2368 Larkspur Lane, San Mateo, CA",
  use: "main_home",
  buyer: "unrelated",
  howAcquired: "bought",
  dateAcquired: "2012-08-15",
  dateSold: "2025-04-25",
  startingBasis: 820_000,
  ownedWithLateSpouse: false,
  buyingCosts: [{ what: "title and escrow", amount: 9500 }],
  improvements: [
    { what: "kitchen", amount: 64_000 },
    { what: "roof", amount: 21_500 },
  ],
  basisReductions: [],
  sellingExpenses: [
    { what: "commissions", amount: 80_500 },
    { what: "escrow, title and transfer tax", amount: 9900 },
  ],
  depreciation: 18_400,
  rentalLossesNotAllowed: false,
  mainHome: {
    ownershipTestMet: true,
    useTestMet: true,
    excludedGainOnAnotherHomeWithinTwoYears: false,
    spouseUseTestMet: true,
    spouseExcludedGainOnAnotherHomeWithinTwoYears: false,
    nonqualifiedUseAfter2008: false,
  },
};
const LOT_FORM = {
  filer: { name: "Gold Country Escrow Inc", tin: "00-0006734" },
  box1: "2025-09-12",
  box2: 480_000,
  box3: "0 Meadow Creek Road, Nevada City, CA 95959",
};
const LOT_SALE = {
  ...NO_COSTS,
  description: "Lot on Meadow Creek Road, Nevada City, CA",
  use: "investment",
  buyer: "unrelated",
  personalUseBefore: false,
  howAcquired: "inherited",
  dateSold: "2025-09-12",
  startingBasis: 205_000,
  sellingExpenses: [{ what: "half of the commission and escrow", amount: 15_600 }],
  sellersPrice: 240_000,
  formAlsoCovers: "another_owner",
};

const HOME = {
  ...LOT,
  use: "main_home",
  description: HOME_FORM.box3,
  dateSold: HOME_FORM.box1,
  startingBasis: 500_000,
  mainHome: HOME_SALE.mainHome,
};

describe("a home bought for $500,000", SLOW, () => {
  it.each([
    [700_000, 0],
    [1_100_000, 100_000],
  ])("reports the couple's full proceeds of %d on Form 8949", async (box2, gain) => {
    const { filing } = await untold("alivia", "joint-" + box2);
    const form = await ingest(filing, { ...HOME_FORM, box2, box6: 0 });
    await sell(filing, { ...HOME, form1099SKey: form.factKey });
    const result = await evaluate(filing);
    expect(lineOf(result, "form-8949.1.part2.row1_proceeds")).toBe(box2);
    expect(lineOf(result, "form-8949.1.part2.row1_gain_loss")).toBe(gain);
    expect(lineOf(result, "form-540.line.17_ca_agi")).toBe(360_000 + gain);
  });

  /*
   * Pub. 523 Worksheets 1–3. Of $218,400 gain, $18,400 of allowed or allowable
   * home-office depreciation is never excluded. A qualifying move at 12 months
   * gives a $125,000 limit instead of the usual $250,000.
   */
  it.each([
    ["both tests met", {}, 18_400],
    [
      "work move",
      {
        useTestMet: false,
        claimsPartialExclusion: true,
        partialExclusion: { taxpayer: { monthsOwned: 24, monthsLived: 12 } },
      },
      93_400,
    ],
    ["no qualifying event", { useTestMet: false, claimsPartialExclusion: false }, 218_400],
  ] as const)("keeps the office depreciation taxable with %s", async (name, answers, gain) => {
    const { filing } = await untold("theodrin", name, { without: /^(rental|ca_passive)\./ });
    const form = await ingest(filing, { ...HOME_FORM, box2: 700_000, box6: 0 });
    const sale = await sell(filing, {
      ...HOME,
      form1099SKey: form.factKey,
      depreciation: 18_400,
      rentalLossesNotAllowed: false,
      mainHome: { ...HOME.mainHome, ...answers },
    });
    expect(sale.adjustedBasis).toBe(481_600);
    const result = await evaluate(filing);
    expect(lineOf(result, "form-1040.line.7a")).toBe(gain);
    expect(lineOf(result, "schedule-d.1.line.19_unrecaptured_sec1250_gain")).toBe(18_400);
    expect(lineOf(result, "form-540.line.17_ca_agi")).toBe(200_000 + gain);
  });
});

describe("alivia's home and lot", SLOW, () => {
  it("give the scenario's facts, and the return is ready", async () => {
    const { filing, expected } = await untold("alivia", "home-and-lot");
    const home = await ingest(filing, HOME_FORM);
    const lot = await ingest(filing, LOT_FORM);
    const first = await sell(filing, { ...HOME_SALE, form1099SKey: home.factKey });
    expect(first.adjustedBasis).toBe(896_600);
    expect(first.stillNeeded).toEqual([expect.stringContaining(lot.factKey)]);
    const second = await sell(filing, { ...LOT_SALE, form1099SKey: lot.factKey });
    expect(second).toMatchObject({ stillNeeded: [], needsCpa: [] });
    const facts = await factsOf(filing);
    for (const [key, value] of expected) expect(facts.get(key), key).toMatchObject(value);
    const result = await evaluate(filing);
    // The lot's two rows reconcile to the full $480,000. The brother's half nets to zero.
    const rows = [1, 2, 3].map((row) => {
      const prefix = "form-8949.1.part2.row" + row;
      return [lineOf(result, prefix + "_proceeds"), lineOf(result, prefix + "_gain_loss")];
    });
    expect(rows).toEqual(
      expect.arrayContaining([
        [240_000, 19_400],
        [240_000, 0],
      ]),
    );
    expect(lineOf(result, "form-8949.1.part2.totals_proceeds")).toBe(2_090_000);
    expect(lineOf(result, "form-1040.line.24")).toBe(87_044);
    expect(lineOf(result, "form-540.line.64_total_tax")).toBe(36_239);
    expect(readyToFile(pendingInputs(result))).toBe(true);
  });

  it("say what a CPA must finish, again when the answer is given again", async () => {
    const { filing } = await untold("alivia", "guest-house");
    const { factKey, saleId } = await ingest(filing, HOME_FORM);
    const mainHome = { ...HOME_SALE.mainHome, businessOrRentalPartOutsideLivingArea: true };
    const sale = { ...HOME_SALE, mainHome, form1099SKey: factKey };
    for (const again of [{}, { saleId }]) {
      const { needsCpa } = await sell(filing, { ...sale, ...again });
      expect(needsCpa).toEqual([expect.stringContaining("outside the living area")]);
    }
    // Told with the next sale too: this one can have waited when it was recorded.
    const lot = await ingest(filing, LOT_FORM);
    const next = await sell(filing, { ...LOT_SALE, form1099SKey: lot.factKey });
    expect(next.needsCpa).toEqual([expect.stringContaining("outside the living area")]);
  });

  it("ask for the property tax only when the return can deduct it", async () => {
    const standard = {
      "decisions.itemize_vs_standard": "standard",
      "decisions.scope.must_file_schedule_a": false,
    };
    const stillNeeded = async (userId: string, decided?: Record<string, unknown>) => {
      const { filing } = await untold("alivia", userId, { decided });
      const { factKey } = await ingest(filing, LOT_FORM);
      const sale = { ...LOT_SALE, form1099SKey: factKey, buyersPartOfTax: 99_000 };
      return (await sell(filing, sale)).stillNeeded;
    };
    expect(await stillNeeded("itemizes")).toEqual([expect.stringContaining("$99,000, is more")]);
    expect(await stillNeeded("standard", standard)).toEqual([]);
  });

  it("take back a sale recorded twice, and then the form that no sale names", async () => {
    const { filing } = await untold("alivia", "taken-back");
    const { factKey, saleId } = await ingest(filing, LOT_FORM);
    await sell(filing, { ...LOT_SALE, form1099SKey: factKey });
    const takeBack = (formOrSale: string) =>
      call(takeBackRealEstateSale, filing, { formOrSale, reason: "It is an LLC's sale" });
    await expect(takeBack(factKey)).rejects.toThrow(/take the sale back first/);
    await takeBack(saleId);
    expect(await isReady(filing)).toBe(false);
    await takeBack(factKey);
    expect(await isReady(filing)).toBe(true);
  });

  it("are refused when they closed in another year", async () => {
    const { filing } = await untold("alivia", "last-year");
    const before = await factsOf(filing);
    await expect(ingest(filing, { ...LOT_FORM, box1: "2024-09-12" })).rejects.toThrow(/2024-09-12/);
    await expect(sell(filing, { ...LOT_SALE, dateSold: "2024-09-12" })).rejects.toThrow(
      /not on the 2025 return/,
    );
    expect(await factsOf(filing)).toEqual(before);
  });
});

describe("A sale after the California allocation", SLOW, () => {
  it("asks for a new net amount once, and keeps it across identical readings", async () => {
    const { filing } = await untold("nildra", "part-year");
    const key = caCaliforniaAmountKey("7a");
    const pending = async () => pendingInputs(await evaluate(filing)).pendingFacts;
    const paper = { ...HOME_FORM, box2: 800_000, box6: 0 };
    const { factKey, saleId } = await ingest(filing, paper);
    const sale = { ...HOME, form1099SKey: factKey };
    await sell(filing, sale);
    expect(await pending()).toContain(key);
    // Assume no CA-source carry or distribution. The two CA stock losses offset $14,800.
    const confirmed = {
      key,
      category: "state_local_tax",
      value: 35_200,
      sourceNote: "Updated California worksheet",
    };
    await call(recordTaxFacts, filing, { facts: [confirmed] });
    expect(lineOf(await evaluate(filing), "form-540nr.1.line.32_ca_agi")).toBe(72_000);
    expect(await pending()).not.toContain(key);
    expect(
      (await ingest(filing, { ...paper, corrected: true, corrects: factKey })).salesTakenBack,
    ).toEqual([]);
    expect(await pending()).not.toContain(key);
    await sell(filing, { ...sale, saleId });
    expect(await pending()).not.toContain(key);
    await sell(filing, { ...sale, saleId, startingBasis: 510_000 });
    expect(await pending()).toContain(key);
    await call(recordTaxFacts, filing, { facts: [{ ...confirmed, value: 25_200 }] });
    expect(await pending()).not.toContain(key);
    await call(takeBackRealEstateSale, filing, { formOrSale: saleId, reason: "Wrong filing" });
    await call(takeBackRealEstateSale, filing, { formOrSale: factKey, reason: "Wrong filing" });
    expect(await pending()).toContain(key);
  });
});

describe("spouses reporting one home on two forms", SLOW, () => {
  it("keeps the sale through a same-box correction and takes it back once for a changed price", async () => {
    const { filing } = await untold("alivia", "two-sellers");
    const half = { ...HOME_FORM, box2: 550_000, box6: 0 };
    const first = await ingest(filing, { ...half, transferor: "taxpayer" });
    const second = await ingest(filing, { ...half, transferor: "spouse" });
    expect(second.factKey).not.toBe(first.factKey);
    const sale = {
      ...HOME,
      form1099SKey: first.factKey,
      secondForm1099SKey: second.factKey,
      sellersPrice: 1_100_000,
    };
    const { saleId } = await sell(filing, sale);
    expect(await gainOf(filing)).toBe(100_000);
    const copy = { ...half, corrected: true, corrects: second.factKey };
    expect((await ingest(filing, copy)).salesTakenBack).toEqual([]);
    expect((await factsOf(filing)).get(second.factKey)).toMatchObject({ owner: "spouse" });
    expect(await gainOf(filing)).toBe(100_000);
    const changed = await ingest(filing, { ...copy, box2: 540_000 });
    expect(changed.salesTakenBack).toEqual([saleId]);
    expect(await isReady(filing)).toBe(false);
    await sell(filing, { ...sale, saleId, sellersPrice: 1_090_000 });
    expect(await gainOf(filing)).toBe(90_000);
    expect(await isReady(filing)).toBe(true);
  });
});
