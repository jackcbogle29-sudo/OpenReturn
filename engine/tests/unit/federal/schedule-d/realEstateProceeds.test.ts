/*
 * One Form 1099-S and more than one owner, form or sale (realEstateProceeds.ts,
 * realEstateSales.ts): column (d) holds what the forms show, and the return
 * holds the sellers' own part, once. The base is the daerid couple: a
 * $1,520,000 home, basis $875,000, selling expenses $98,400.
 */

import { describe, expect, it } from "vitest";
import {
  REAL_ESTATE_SALE_GAPS,
  isRealEstateSale,
  isUnsupportedRealEstateSale,
  makeBusinessPropertySaleFactKey,
  makeForm1099SFactKey,
  makeInstallmentSaleFactKey,
  makeRealEstateSaleFactKey,
  readBusinessPropertySaleFacts,
  type Form1099SFactValue,
  type RealEstateSaleFactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { realEstateSaleWaits } from "../../../../src/federal/schedule-d/realEstateWaits.js";
import {
  saleDocumentHold,
  saleDocuments,
} from "../../../../src/federal/schedule-d/saleDocuments.js";
import {
  BASE_FORM,
  BASE_SALE,
  FORM_KEY,
  LINE_16,
  ROW,
  SALE_KEY,
  factRow,
  homeSale,
  partIIRow,
  run,
} from "./homeSaleHelpers.js";

const SECOND_FORM = makeForm1099SFactKey("lakeshore-escrow", "fremont-home-spouse");
const secondForm = (box2: number) => factRow("other", SECOND_FORM, { ...BASE_FORM, box2 });
const LOT: RealEstateSaleFactValue = {
  description: "Lot 4, Cle Elum, WA",
  dateAcquired: "03/02/2012",
  dateSold: "07/18/2025",
  form1099SKey: FORM_KEY,
  basis: 380000,
  sellingExpenses: 27000,
  use: "investment",
};

describe("a co-owner's Form 1099-S that shows the whole price (decision schedule-d-4)", () => {
  it("the owner's part is one row and the rest a code N row: (d) adds to box 2", () => {
    const half = run({
      form: { ...BASE_FORM, box2: 900000 },
      sale: { ...LOT, grossProceeds: 450000 },
    });
    expect(half.value("form-8949", ROW.proceeds)).toBe(450000);
    expect(half.value("form-8949", ROW.gain)).toBe(43000);
    const rest = partIIRow(2);
    expect(half.value("form-8949", rest.description)).toBe("Other owner's part");
    expect(half.value("form-8949", rest.proceeds)).toBe(450000);
    expect(half.value("form-8949", rest.code)).toBe("N");
    expect(half.value("form-8949", rest.amount)).toBe(-450000);
    expect(half.value("form-8949", rest.gain)).toBe(0);
    expect(half.value("schedule-d", "0.line.10_proceeds")).toBe(900000);
    expect(half.value("schedule-d", LINE_16)).toBe(43000);
  });

  it("box 2 alone is the owner's price when none is stated", () => {
    const whole = run({ form: { ...BASE_FORM, box2: 900000 }, sale: LOT });
    expect(whole.value("schedule-d", LINE_16)).toBe(493000);
    expect(whole.value("form-8949", partIIRow(2).code)).toBeUndefined();
  });

  /* irs-8949-inst-2025::sec::part-ii::b18: "enter the correct proceeds in column (d)". */
  it("a stated price above box 2 is column (d)", () => {
    const more = run({
      form: { ...BASE_FORM, box2: 900000 },
      sale: { ...LOT, grossProceeds: 910000 },
    });
    expect(more.value("form-8949", ROW.proceeds)).toBe(910000);
    expect(more.value("form-8949", partIIRow(2).code)).toBeUndefined();
  });
});

describe("a form for each spouse", () => {
  const bothForms = { secondForm1099SKey: SECOND_FORM, basis: 200000, sellingExpenses: 0 };
  const form = { ...BASE_FORM, box2: 600000 };

  it("each form shows half: the two boxes 2 are the price, with one $500,000 exclusion", () => {
    const home = run({ form, sale: homeSale({}, bothForms), more: [secondForm(600000)] });
    expect(home.value("form-8949", ROW.proceeds)).toBe(1200000);
    expect(home.value("form-8949", ROW.gain)).toBe(500000);
    expect(home.value("form-1040", "line.7a")).toBe(500000);
    expect(home.pendingFacts).not.toContain(SALE_KEY);
  });

  it("each form shows the whole price: the stated price counts once", () => {
    const sale = homeSale({}, { ...bothForms, grossProceeds: 600000 });
    const home = run({ form, sale, more: [secondForm(600000)] });
    expect(home.value("form-8949", ROW.gain)).toBe(0);
    expect(home.value("form-8949", partIIRow(2).code)).toBe("N");
    expect(home.value("schedule-d", "0.line.10_proceeds")).toBe(1200000);
  });

  it("a sale that shares both forms leaves the rest to one code N row", () => {
    const shed = factRow("capital_gains", makeRealEstateSaleFactKey("shed"), {
      ...LOT,
      secondForm1099SKey: SECOND_FORM,
      grossProceeds: 100000,
      basis: 90000,
      sellingExpenses: 0,
    });
    const sale = homeSale({}, { ...bothForms, grossProceeds: 500000 });
    const home = run({ form, sale, more: [secondForm(600000), shed] });
    expect(home.pendingFacts).not.toContain(SALE_KEY);
    expect(home.value("schedule-d", "0.line.10_proceeds")).toBe(1200000);
    expect(home.value("schedule-d", LINE_16)).toBe(10000);
  });

  /* Lots sold together: the first one's price alone. The forms show $600,000 each, or $400,000 and $200,000. */
  it.each([
    [600000, 600000, 350000, "$250,000"],
    [600000, 600000, 750000, "$450,000"],
    [400000, 200000, 450000, "$150,000"],
    [400000, 200000, 400000, "$200,000"],
  ])("two forms of %d and %d and a price of %d wait for the rest", (first, second, price, left) => {
    const lot = { ...LOT, secondForm1099SKey: SECOND_FORM, otherOwner: false };
    const waitsAt = (grossProceeds: number) =>
      realEstateSaleWaits(
        [
          factRow("other", FORM_KEY, { ...BASE_FORM, box2: first }),
          secondForm(second),
          factRow("capital_gains", SALE_KEY, { ...lot, grossProceeds }),
        ],
        true,
      );
    expect(waitsAt(price)).toEqual([
      { key: SALE_KEY, reason: expect.stringContaining(`The price is ${left} less than box 2`) },
    ]);
    expect(waitsAt(first + second)).toEqual([]);
    expect(waitsAt(first)).toHaveLength(first === second ? 0 : 1);
  });

  it.each([600000, 1200000])(
    "two lots for %d are the whole price, also when one names one form",
    (price) => {
      const lots = [
        { secondForm1099SKey: SECOND_FORM, grossProceeds: 350000 },
        { grossProceeds: price - 350000 },
      ].map((lot, index) =>
        factRow("capital_gains", makeRealEstateSaleFactKey(`lot-${index}`), {
          ...LOT,
          ...lot,
          otherOwner: false,
        }),
      );
      const forms = [
        factRow("other", FORM_KEY, { ...BASE_FORM, box2: 600000 }),
        secondForm(600000),
      ];
      expect(realEstateSaleWaits([...forms, ...lots], true)).toEqual([]);
    },
  );

  it("the same form named twice is not a sale the engine can read", () => {
    expect(isRealEstateSale({ ...BASE_SALE, secondForm1099SKey: FORM_KEY })).toBe(false);
  });
});

describe("one form that two facts name counts once", () => {
  const investment = { ...LOT, basis: 600000, sellingExpenses: 0 };
  const other = {
    rental: factRow("other", makeBusinessPropertySaleFactKey("fremont"), {
      description: "4417 Fremont Ave N",
      kind: "land",
      dateAcquired: "2014-06-16",
      dateSold: "2025-07-18",
      costOrOtherBasis: 500000,
      form1099SKey: FORM_KEY,
    }),
    installment: factRow("capital_gains", makeInstallmentSaleFactKey("fremont"), {
      description: "4417 Fremont Ave N",
      form1099SKey: FORM_KEY,
    }),
    "real estate": factRow("capital_gains", makeRealEstateSaleFactKey("lot-5"), {
      ...investment,
      grossProceeds: 500000,
    }),
  };

  it.each(Object.entries(other))(
    "with a %s sale, the real estate sale waits for its own price",
    (_, more) => {
      expect(run({ sale: investment, more: [more] }).pendingFacts).toContain(SALE_KEY);
      const priced = run({ sale: { ...investment, grossProceeds: 1520000 }, more: [more] });
      expect(priced.pendingFacts).not.toContain(SALE_KEY);
    },
  );

  it("two sales with their own prices are two rows and no code N row", () => {
    const both = run({
      sale: { ...investment, grossProceeds: 1020000 },
      more: [other["real estate"]],
    });
    expect(both.value("schedule-d", "0.line.10_proceeds")).toBe(1520000);
    expect(both.value("schedule-d", LINE_16)).toBe(320000);
    expect(both.value("form-8949", partIIRow(3).proceeds)).toBeUndefined();
  });

  describe("prices that add to less than box 2", () => {
    const short = { ...investment, grossProceeds: 920000 };
    const LAST = SALE_KEY > other["real estate"].key ? SALE_KEY : other["real estate"].key;

    it("the later sale waits, and says how much is missing", () => {
      const both = run({ sale: short, more: [other["real estate"]] });
      expect(both.pendingFacts).toContain(LAST);
      expect(both.value("schedule-d", LINE_16)).toBeUndefined();
      const facts = [
        factRow("other", FORM_KEY, BASE_FORM),
        factRow("capital_gains", SALE_KEY, short),
        other["real estate"],
      ];
      expect(realEstateSaleWaits(facts, true)).toEqual([
        { key: LAST, reason: expect.stringContaining("$100,000 less than box 2") },
      ]);
    });

    it("another owner has the rest: a code N row", () => {
      const both = run({ sale: { ...short, otherOwner: true }, more: [other["real estate"]] });
      expect(both.pendingFacts).not.toContain(LAST);
      expect(both.value("form-8949", partIIRow(3).code)).toBe("N");
      expect(both.value("schedule-d", "0.line.10_proceeds")).toBe(1520000);
      expect(both.value("schedule-d", LINE_16)).toBe(220000);
    });
  });
});

describe("a form that does not fit its sale", () => {
  const reasonOf = (form: Partial<Form1099SFactValue>, sale: Partial<RealEstateSaleFactValue>) =>
    realEstateSaleWaits(
      [
        factRow("other", FORM_KEY, { ...BASE_FORM, box2: 900000, ...form }),
        factRow("capital_gains", SALE_KEY, { ...LOT, ...sale }),
      ],
      false,
    ).map(({ reason }) => reason);

  /* irs-8949-inst-2025::sec::part-ii::b18: box 4 means that the proceeds are more than box 2. */
  it("box 4 with a price below box 2 waits, unless another owner has a part", () => {
    expect(reasonOf({ box4: true }, {})).toEqual([expect.stringContaining("must state it")]);
    expect(reasonOf({ box4: true }, { grossProceeds: 800000 })).toEqual([
      expect.stringContaining("less than box 2"),
    ]);
    expect(reasonOf({ box4: true }, { grossProceeds: 950000 })).toEqual([]);
    expect(reasonOf({ box4: true }, { grossProceeds: 500000, otherOwner: true })).toEqual([]);
  });

  it("one sale below box 2 waits when no one else owned a part", () => {
    expect(reasonOf({}, { grossProceeds: 500000, otherOwner: false })).toEqual([
      expect.stringContaining("$400,000 less than box 2"),
    ]);
    expect(reasonOf({}, { grossProceeds: 900000, otherOwner: false })).toEqual([]);
    expect(reasonOf({}, { grossProceeds: 500000, otherOwner: true })).toEqual([]);
  });

  it("a closing in another year waits", () => {
    expect(reasonOf({ box1: "2024-07-18" }, {})).toEqual([
      "The Form 1099-S shows a closing on 2024-07-18, which is not in 2025.",
    ]);
  });

  it("a form that is not on the return waits, with a price too", () => {
    const absent = { form1099SKey: SECOND_FORM, grossProceeds: 900000 };
    expect(reasonOf({}, absent)).toContain(
      `The sale names the Form 1099-S ${SECOND_FORM}, which is not on the return.`,
    );
  });
});

describe("a fact that no form reads names no Form 1099-S", () => {
  const strays: Array<[string, TaxFactRow]> = [
    ["a sale's key with a third part", factRow("capital_gains", `${SALE_KEY}.lot`, LOT)],
    ["a sale in another category", factRow("other", makeRealEstateSaleFactKey("lot"), LOT)],
    [
      "a business property sale in another category",
      factRow("capital_gains", makeBusinessPropertySaleFactKey("lot"), LOT),
    ],
  ];

  it.each(strays)("%s: the form still asks for its sale", (_, stray) => {
    const asks = run({ sale: undefined, more: [stray] });
    expect(asks.pendingFacts).toContain(SALE_KEY);
    expect(asks.value("schedule-d", LINE_16)).toBeUndefined();
  });

  it("the wait names the stray fact", () => {
    const form = factRow("other", FORM_KEY, BASE_FORM);
    const reasons = strays.map(([, stray]) => realEstateSaleWaits([form, stray], true)[0]?.reason);
    expect(reasons).toEqual([
      expect.stringContaining(`${SALE_KEY}.lot names`),
      expect.stringContaining("in the category other"),
      expect.stringContaining("in the category capital_gains"),
    ]);
    expect(realEstateSaleWaits([form], true)).toEqual([
      { key: SALE_KEY, reason: `No sale on the return names the Form 1099-S ${FORM_KEY}.` },
    ]);
  });

  it("a stray fact takes no part of a real sale's form", () => {
    const sold = run({ sale: LOT, more: [strays[1][1]] });
    expect(sold.pendingFacts).not.toContain(SALE_KEY);
    expect(sold.value("schedule-d", LINE_16)).toBe(1113000);
  });
});

/* usc-26-2025::sec::s121::b-3: a person excludes the gain on one home in 2 years. */
describe("two main homes sold in one year", () => {
  const OTHER_FORM = makeForm1099SFactKey("lakeshore-escrow", "condo");
  const OTHER_SALE = makeRealEstateSaleFactKey("lakeshore-escrow-condo");
  const condo = (answers: Parameters<typeof homeSale>[0]) => [
    factRow("other", OTHER_FORM, { ...BASE_FORM, box1: "2025-11-03", box2: 400000 }),
    factRow(
      "capital_gains",
      OTHER_SALE,
      homeSale(answers, {
        form1099SKey: OTHER_FORM,
        dateSold: "11/03/2025",
        basis: 250000,
        sellingExpenses: 0,
      }),
    ),
  ];

  it("the later sale waits when it says no other gain was excluded", () => {
    const two = run({ status: "single", more: condo({}) });
    expect(two.pendingFacts).toContain(OTHER_SALE);
    expect(two.pendingFacts).not.toContain(SALE_KEY);
    expect(two.value("schedule-d", LINE_16)).toBeUndefined();
  });

  it("the later sale's gain is taxed once it says so", () => {
    const more = condo({
      excludedGainOnAnotherHomeWithinTwoYears: true,
      claimsPartialExclusion: false,
    });
    const two = run({ status: "single", more });
    expect(two.pendingFacts).not.toContain(OTHER_SALE);
    expect(two.value("schedule-d", LINE_16)).toBe(296600 + 150000);
  });

  it("two spouses who each sold their own home exclude $250,000 each", () => {
    const more = condo({ useTestMet: false, claimsPartialExclusion: false });
    const sale = homeSale({ spouseUseTestMet: false, claimsPartialExclusion: false });
    const two = run({ sale, more });
    expect(two.pendingFacts).toEqual(run({ sale }).pendingFacts);
    expect(two.value("schedule-d", LINE_16)).toBe(296600);
  });
});

describe("the dates of a sale", () => {
  const cases: Array<[string, Partial<RealEstateSaleFactValue>]> = [
    ["a sale of another year", { dateSold: "07/18/2024" }],
    ["an ISO date", { dateSold: "2025-07-18" }],
    ["VARIOUS", { dateAcquired: "VARIOUS" }],
    ["a day the calendar lacks", { dateSold: "02/30/2025" }],
    ["a property acquired after it was sold", { dateAcquired: "08/01/2025" }],
  ];
  it.each(cases)("%s waits on the sale, not on a Form 8949 box", (_, dates) => {
    const waits = run({ sale: { ...LOT, ...dates } });
    expect(waits.pendingFacts).toContain(SALE_KEY);
    expect(waits.value("schedule-d", LINE_16)).toBeUndefined();
  });

  it.each([
    ["The property was sold on 07/18/2024, which is not in 2025.", { dateSold: "07/18/2024" }],
    [
      "The date acquired, 08/01/2025, is after the date of the sale, 07/18/2025.",
      { dateAcquired: "08/01/2025" },
    ],
  ])("%s", (reason, dates) => {
    const facts = [
      factRow("other", FORM_KEY, BASE_FORM),
      factRow("capital_gains", SALE_KEY, { ...LOT, ...dates }),
    ];
    expect(realEstateSaleWaits(facts, false)).toEqual([{ key: SALE_KEY, reason }]);
  });

  it("an inherited property is long-term", () => {
    const inherited = run({ sale: { ...LOT, dateAcquired: "INHERITED" } });
    expect(inherited.value("schedule-d", "0.line.15_net_long_term_gain_loss")).toBe(1113000);
  });
});

describe("a sale the return cannot figure", () => {
  const unsupported = {
    description: LOT.description,
    dateSold: LOT.dateSold,
    form1099SKey: FORM_KEY,
  };

  it("files Schedule D with lines 15 and 16 the gap, and asks nothing", () => {
    const sale = run({ sale: { ...unsupported, notSupported: "paid_over_time" } });
    expect(sale.files("schedule-d")).toBe(true);
    expect(sale.gapOf("schedule-d", LINE_16)).toContain("Form 6252");
    expect(sale.behindGap("form-1040", "line.7a")).toContain("Form 6252");
    expect(sale.pendingFacts).not.toContain(SALE_KEY);
  });

  it("each value has its reason, and another value is not one", () => {
    for (const notSupported of REAL_ESTATE_SALE_GAPS) {
      const sale = { ...unsupported, notSupported };
      expect(isUnsupportedRealEstateSale(sale)).toBe(true);
      const documents = saleDocuments([factRow("capital_gains", SALE_KEY, sale)]);
      expect(saleDocumentHold(documents)).toMatchObject({
        gap: expect.stringMatching(/^real_estate_sale\.[^:]+: .+\.$/),
      });
    }
    expect(isUnsupportedRealEstateSale({ ...unsupported, notSupported: "other" })).toBe(false);
  });
});

describe("a sale taken back", () => {
  const replaced = { replacedBy: makeBusinessPropertySaleFactKey("fremont") };

  it("a real estate sale another fact replaces adds nothing and waits for nothing", () => {
    const gone = run({
      form: undefined,
      sale: undefined,
      more: [factRow("capital_gains", SALE_KEY, replaced)],
    });
    expect(gone.files("schedule-d")).toBe(false);
    expect(gone.pendingFacts).not.toContain(SALE_KEY);
  });

  it("a Form 1099-S taken back asks for no sale", () => {
    const gone = (replacedBy: string) => [factRow("other", FORM_KEY, { ...BASE_FORM, replacedBy })];
    for (const by of [SECOND_FORM, "nothing"]) {
      expect(saleDocuments(gone(by)).unreportedForms1099S).toEqual([]);
      expect(realEstateSaleWaits(gone(by), true)).toEqual([]);
    }
  });

  it("a business property sale is not read, and is not malformed", () => {
    const row = factRow("other", makeBusinessPropertySaleFactKey("land"), { replacedBy: SALE_KEY });
    expect(readBusinessPropertySaleFacts([row])).toEqual({ sales: [], malformedKeys: [] });
  });
});

describe("nothing is asked that cannot change the gain", () => {
  const small = { basis: 1200000 };

  it("a joint return: one spouse's $250,000 covers the gain", () => {
    const sale = homeSale({ spouseUseTestMet: undefined }, small);
    const home = run({ sale });
    expect(home.pendingFacts).not.toContain(SALE_KEY);
    expect(home.value("form-8949", ROW.gain)).toBe(0);
    const failed = homeSale({ spouseUseTestMet: false }, small);
    expect(run({ sale: failed }).pendingFacts).not.toContain(SALE_KEY);
  });

  it("a seller-financed home with the whole gain excluded is no gap", () => {
    const home = run({ sale: homeSale({ sellerFinanced: true }, small) });
    expect(home.value("form-8949", ROW.gain)).toBe(0);
  });
});
