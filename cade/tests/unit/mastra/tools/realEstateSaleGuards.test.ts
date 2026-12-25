import {
  getForm1099SFacts,
  getRealEstateSaleFacts,
  makeForm1099SFactKey,
  makeRealEstateSaleFactKey,
  readBusinessPropertySaleFacts,
  type Form1099SFactValue,
  type RentalFactValue,
} from "@openreturn/engine/facts";
import { describe, expect, it } from "vitest";
import { saleIdOfForm } from "../../../../src/mastra/tools/entities/realEstateSaleIdentity";
import {
  realEstateSaleInput,
  type RealEstateSaleInput,
} from "../../../../src/mastra/tools/entities/realEstateSaleSchema";
import {
  realEstateSaleRecord,
  type SaleRecord,
} from "../../../../src/mastra/tools/entities/recordRealEstateSale";
import { takeBackRows } from "../../../../src/mastra/tools/entities/takeBackRealEstateSale";
import {
  BUILDING_KEY,
  FORM_KEY,
  HOME,
  LAND,
  LAND_KEY,
  RENTAL,
  SALE_KEY,
  SPOUSE_FORM_KEY,
  after,
  form,
  rentalFact,
  row,
} from "./realEstateSaleFixtures";

const { form1099SKey: _form, ...NO_FORM } = LAND;

describe("it records nothing", () => {
  const { startingBasis: _basis, dateAcquired: _date, ...incomplete } = LAND;
  const { mainHome: _home, ...noAnswers } = HOME;
  it.each<[string, RealEstateSaleInput, Partial<Form1099SFactValue>, RegExp]>([
    ["closed in another year", { ...LAND, dateSold: "2024-12-30" }, {}, /not on the 2025 return/],
    ["an answer is missing", incomplete, {}, /needs: startingBasis, dateAcquired\./],
    ["a home has no exclusion answers", noAnswers, {}, /needs: mainHome\./],
    ["there is no price", NO_FORM, {}, /sellersPrice/],
    ["part of the price is property", LAND, { box4: true }, /property or services/],
    ["the form is not recorded", { ...LAND, form1099SKey: SPOUSE_FORM_KEY }, {}, /ingest it first/],
    [
      "the depreciation is over the cost",
      { ...LAND, depreciation: 300_000, rentalLossesNotAllowed: false },
      {},
      /more than/,
    ],
    ["a rental has no rentalId", { ...RENTAL, rentalId: undefined }, {}, /its rentalId/],
    ["a rental names a business", { ...RENTAL, businessId: "none" }, {}, /its rentalId/],
    ["a business has no businessId", { ...RENTAL, use: "business" }, {}, /its businessId/],
    [
      "the land has a value and no cost",
      { ...RENTAL, rentalOrBusiness: { landCost: 0, landValue: 1, buildingValue: 1 } },
      {},
      /go together/,
    ],
    [
      "the land cost more than the property",
      { ...RENTAL, rentalOrBusiness: { landCost: 250_000, landValue: 1, buildingValue: 1 } },
      {},
      /does not fit/,
    ],
    [
      "nonqualified use has no dates",
      { ...HOME, mainHome: { ...HOME.mainHome!, nonqualifiedUse: [] } },
      {},
      /nonqualifiedUse/,
    ],
  ])("when %s", (_, input, printed, reason) => {
    expect(() => realEstateSaleRecord(input, [form(FORM_KEY, printed), rentalFact()])).toThrow(
      reason,
    );
  });
});

/* LAND is sold for 600,000.50: a basis of 258,295.30 and 31,500.75 of selling expenses. */
const AT_A_LOSS = { startingBasis: 700_000 };
const RENTAL_AT_A_LOSS = {
  ...RENTAL,
  ...AT_A_LOSS,
};

describe("the forms and the price", () => {
  const both = [form(), form(SPOUSE_FORM_KEY, { owner: "spouse" })];
  const couple = { ...LAND, secondForm1099SKey: SPOUSE_FORM_KEY };

  it.each<[string, Partial<RealEstateSaleInput>, RegExp]>([
    ["one form named twice", { secondForm1099SKey: FORM_KEY }, /are the same form/],
    ["only a second form", { form1099SKey: undefined }, /goes with form1099SKey/],
    ["a day that is not the form's", { dateSold: "2025-05-15" }, /closing is 2025-05-14, not/],
    ["two forms with one amount", {}, /Both forms show 600000.5: ask/],
  ])("refuses %s", (_, answers, reason) => {
    expect(() => realEstateSaleRecord({ ...couple, ...answers }, both)).toThrow(reason);
  });

  it("refuses a corrected copy as the other spouse's form", () => {
    const copyKey = makeForm1099SFactKey("juniper-title-company", "2025-05-14-88-alder-court");
    const forms = [form(), form(copyKey, { box2: 610_000 })];
    const sale = { ...LAND, secondForm1099SKey: copyKey };
    expect(() => realEstateSaleRecord(sale, forms)).toThrow(
      `transferor "spouse" and corrects: "${copyKey}". It is a corrected copy or a second reading: ingest it again with corrects: "${FORM_KEY}"`,
    );
  });

  it("does not count a spouse's own copy as the other spouse's share", () => {
    const forms = [form(FORM_KEY, { owner: "spouse" }), form(SPOUSE_FORM_KEY, { owner: "spouse" })];
    expect(() => realEstateSaleRecord({ ...couple, sellersPrice: 1_200_001 }, forms)).toThrow(
      /same spouse/,
    );
  });

  it("takes the whole price that both spouses' forms show, or each one's half", () => {
    for (const sellersPrice of [600_000.5, 1_200_001]) {
      const { rows } = realEstateSaleRecord({ ...couple, sellersPrice }, both);
      expect(rows[0]?.value).toMatchObject({ grossProceeds: sellersPrice });
    }
  });

  it("refuses a price from memory that is not the form's", () => {
    const sale = (answers: Partial<RealEstateSaleInput>, box4?: boolean) => () =>
      realEstateSaleRecord({ ...LAND, ...answers }, [form(FORM_KEY, { box4 })]);
    expect(sale({ sellersPrice: 590_000 })).toThrow(/less than the gross proceeds .* 600000.5/);
    expect(sale({ sellersPrice: 610_000 })).toThrow(/more than the gross proceeds/);
    expect(sale({ formAlsoCovers: "another_owner" })).toThrow(/as sellersPrice/);
    expect(sale({ sellersPrice: 590_000 }, true)).toThrow(/less than/);
    expect(sale({ sellersPrice: 610_000 }, true)).not.toThrow();
    expect(sale({ sellersPrice: 600_000.5 })).not.toThrow();
    expect(sale({ sellersPrice: 300_000, formAlsoCovers: "another_property" })).not.toThrow();
  });
});

describe("the property and the dates", () => {
  const facts = [form(), rentalFact()];

  it.each<[string, RealEstateSaleInput, RegExp]>([
    ["bought after it was sold", { ...LAND, dateAcquired: "2025-05-15" }, /is after the sale/],
    ["a rental not on the return", { ...RENTAL, rentalId: "9-elm" }, /9-elm .*88-alder-ct/],
    [
      "a business not on the return",
      { ...RENTAL, use: "business", rentalId: undefined, businessId: "cafe" },
      /businessId cafe \(recorded: none\)/,
    ],
  ])("refuses a property %s", (_, input, reason) => {
    expect(() => realEstateSaleRecord(input, facts)).toThrow(reason);
  });

  it("asks for the losses that a rental's sale can free", () => {
    const rental = rentalFact({ priorYearUnallowedLoss: undefined });
    expect(() => realEstateSaleRecord(RENTAL, [form(), rental])).toThrow(/priorYearUnallowedLoss/);
  });

  it("asks for California's total depreciation when this year's is another amount than the federal one", () => {
    const sell = (value: Partial<RentalFactValue>, californiaDepreciation?: number) => () =>
      realEstateSaleRecord(
        { ...RENTAL, rentalOrBusiness: { ...RENTAL.rentalOrBusiness!, californiaDepreciation } },
        [form(), rentalFact(value)],
      );
    const line18 = { expenses: { depreciationOrDepletion: 12_000 } };
    const older = { depreciation: { priorYearMacrs: 12_000 } };
    for (const [same, other] of [
      [
        { ...line18, californiaDepreciation: 12_000 },
        { ...line18, californiaDepreciation: 9000 },
      ],
      [older, { depreciation: { ...older.depreciation, californiaPriorYearDepreciation: 9000 } }],
    ]) {
      expect(sell(same!)).not.toThrow();
      expect(sell(other!)).toThrow(/California's total depreciation/);
      expect(sell(other!, 57_000)).not.toThrow();
    }
  });

  it("takes a property bought the day it was sold", () => {
    expect(() =>
      realEstateSaleRecord({ ...LAND, dateAcquired: "2025-05-14" }, facts),
    ).not.toThrow();
  });
});

describe("a sale the return cannot figure", () => {
  const record = (input: RealEstateSaleInput, sold?: boolean) => () =>
    realEstateSaleRecord(input, [form(), rentalFact({ disposedOfEntirely: sold })]);

  it("is a former home sold at a loss, not one sold at a gain", () => {
    const before = { personalUseBefore: true };
    expect(record({ ...RENTAL_AT_A_LOSS, ...before })).toThrow(/former_home_sold_at_loss/);
    for (const howAcquired of ["bought", "gift"] as const) {
      const former = { ...LAND, ...AT_A_LOSS, ...before, howAcquired };
      expect(record(former)).toThrow(/former_home_sold_at_loss/);
    }
    // 600,000.50 less 31,500.75 of selling expenses is under this basis.
    const small = {
      startingBasis: 575_000,
      buyingCosts: [],
      improvements: [],
      basisReductions: [],
    };
    expect(record({ ...LAND, ...small, ...before })).toThrow(/former_home_sold_at_loss/);
    expect(record({ ...RENTAL, ...before })).not.toThrow();
    expect(record(RENTAL_AT_A_LOSS)).not.toThrow();
    // The house they grew up in and inherited is no former home of theirs as its owner.
    expect(realEstateSaleInput.shape.personalUseBefore.description).toContain(
      "after it became theirs",
    );
  });

  it("is a loss on a sale to a relative, and any sale to their own company", () => {
    const relative = { buyer: "relative" as const };
    const company = { buyer: "own_company_or_trust" as const };
    expect(record({ ...LAND, ...AT_A_LOSS, ...relative })).toThrow(/sold_to_related_party/);
    expect(record({ ...RENTAL_AT_A_LOSS, ...relative })).toThrow(/sold_to_related_party/);
    expect(record({ ...LAND, ...relative })).not.toThrow();
    // A loss on a home is not deductible whoever buys it.
    expect(record({ ...HOME, ...AT_A_LOSS, ...relative })).not.toThrow();
    expect(record({ ...RENTAL, ...company })).toThrow(/sold_to_related_party/);
    expect(record({ ...HOME, ...company })).toThrow(/sold_to_related_party/);
    expect(record({ ...HOME, buyer: "spouse" })).toThrow(/no gain or loss/);
  });

  it("is a rental sold to a relative that says it was sold to someone unrelated", () => {
    const sale = { ...RENTAL, buyer: "relative" as const };
    expect(record(sale, true)).toThrow(/disposedOfEntirely false/);
    expect(record(sale, false)).not.toThrow();
    expect(record(RENTAL, true)).not.toThrow();
  });

  it("is a former rental with losses that were never allowed", () => {
    const home = { ...HOME, depreciation: 18_000 };
    expect(record(home)).toThrow(/still needs: rentalLossesNotAllowed/);
    expect(record({ ...home, rentalLossesNotAllowed: true })).toThrow(/rental_losses_not_used/);
  });
});

describe("which sale it is", () => {
  const facts = [form(), rentalFact()];

  it("reads the key that pendingFacts lists as the sale's id", () => {
    const land = realEstateSaleRecord({ ...LAND, saleId: SALE_KEY }, facts);
    expect(land.factKeys).toEqual([SALE_KEY]);
    expect(getRealEstateSaleFacts(after(land, facts))).toHaveLength(1);
    const rental = realEstateSaleRecord({ ...RENTAL, saleId: BUILDING_KEY }, facts);
    expect(rental.factKeys).toEqual([BUILDING_KEY, LAND_KEY]);
    expect(readBusinessPropertySaleFacts(after(rental, facts)).sales).toHaveLength(2);
    const marked = realEstateSaleRecord({ ...RENTAL, saleId: "business_property_sale.elm" }, facts);
    expect(marked.saleId).toBe("elm");
  });

  it("refuses an id that no fact key can hold", () => {
    expect(() => realEstateSaleRecord({ ...LAND, saleId: FORM_KEY }, facts)).toThrow(
      /is not a saleId/,
    );
  });

  it("asks about a sale told first, whatever its day, before it records its form's", () => {
    const told = realEstateSaleRecord(
      { ...NO_FORM, dateSold: "2025-05-12", sellersPrice: 600_000 },
      facts,
    );
    const recorded = after(told, facts);
    const byForm = { ...LAND, saleId: saleIdOfForm(FORM_KEY) };
    expect(() => realEstateSaleRecord(byForm, recorded)).toThrow(
      /saleId 88-alder-ct \(88 Alder Ct, Fresno, CA, closed 2025-05-12\)/,
    );
    const later = realEstateSaleRecord({ ...LAND, saleId: told.saleId }, recorded);
    expect(later.factKeys).toEqual(told.factKeys);
    expect(realEstateSaleRecord({ ...byForm, differentProperty: true }, recorded).saleId).toBe(
      saleIdOfForm(FORM_KEY),
    );
  });

  it("asks about a sale told after the one its form reports, and one of the same day", () => {
    const recorded = after(realEstateSaleRecord(LAND, facts), facts);
    const told = { ...NO_FORM, description: "90 Alder Ct", sellersPrice: 300_000 };
    for (const dateSold of [LAND.dateSold, "2025-08-01"]) {
      expect(() => realEstateSaleRecord({ ...told, dateSold }, recorded)).toThrow(
        `saleId ${saleIdOfForm(FORM_KEY)}`,
      );
    }
    expect(realEstateSaleRecord({ ...told, differentProperty: true }, recorded).saleId).toBe(
      "90-alder-ct",
    );
  });

  it("takes two sales that closed on different days, each with its form", () => {
    const otherKey = makeForm1099SFactKey("juniper-title-co", "2025-08-01-9-elm-st");
    const other = form(otherKey, { box1: "2025-08-01" });
    const recorded = [...after(realEstateSaleRecord(LAND, facts), facts), other];
    const second = {
      ...LAND,
      description: "9 Elm St",
      form1099SKey: otherKey,
      dateSold: "2025-08-01",
    };
    expect(realEstateSaleRecord(second, recorded).factKeys).toEqual([
      makeRealEstateSaleFactKey(saleIdOfForm(otherKey)),
    ]);
  });
});

describe("a sale that a corrected form took back", () => {
  const taken = (sale: SaleRecord) =>
    sale.rows.map(({ category, key }) => row(category, key, { replacedBy: "nothing" }));
  const saleId = "88-alder-ct";
  const { form1099SKey: _key, ...other } = LAND;

  it("is recorded again under its id, next to another sale with no form", () => {
    const first = realEstateSaleRecord({ ...LAND, saleId }, [form()]);
    const second = realEstateSaleRecord(
      {
        ...other,
        description: "Lot 3, Heron Loop",
        dateSold: "2025-09-01",
        sellersPrice: 90_000,
        startingBasis: 80_000,
        sellingExpenses: [],
        differentProperty: true,
      },
      after(first, [form()]),
    );
    const rows = after(second, after(first, [form()]));
    /* The newest row comes first. */
    const corrected = [...taken(first), ...rows];
    expect(realEstateSaleRecord({ ...LAND, saleId }, corrected).saleId).toBe(saleId);
    expect(() =>
      realEstateSaleRecord({ ...LAND, saleId, description: "9 Elm Street" }, corrected),
    ).toThrow(/is recorded as the sale of 88 Alder Ct/);
  });
});

describe("takeBackRows", () => {
  const before = [form(), rentalFact()];

  it("takes a form off the return, once no sale names it", () => {
    const recorded = after(realEstateSaleRecord(LAND, before), before);
    expect(() => takeBackRows(FORM_KEY, recorded)).toThrow(/names this form/);
    const rows = takeBackRows(FORM_KEY, before);
    expect(rows).toEqual([{ category: "other", key: FORM_KEY, value: { replacedBy: "nothing" } }]);
    expect(getForm1099SFacts(rows)).toEqual(new Map());
    expect(() => takeBackRows(SPOUSE_FORM_KEY, before)).toThrow(/No Form 1099-S is recorded/);
  });

  it("takes every fact of a sale off the return, a malformed one too", () => {
    const rental = realEstateSaleRecord(RENTAL, before);
    const recorded = after(rental, before);
    expect(takeBackRows(rental.saleId, recorded).map(({ key }) => key)).toEqual([
      BUILDING_KEY,
      LAND_KEY,
    ]);
    expect(takeBackRows(SALE_KEY, [row("capital_gains", SALE_KEY, null)])).toHaveLength(1);
    expect(() => takeBackRows("elm", recorded)).toThrow(`recorded: ${rental.saleId}`);
  });
});
