/*
 * Every kind of document a family can hold (scenarios/families/formTypes.ts), in
 * every layout: the page shows each value, and the facts have the keys that
 * Cade's readers write (cade/src/mastra/tools/ingest).
 */

import { PDFPage } from "@cantoo/pdf-lib";
import { describe, expect, it, vi } from "vitest";
import { TEXAS } from "../helpers/changedFamily.js";
import { notRecorded } from "../helpers/drawnValues.js";
import { drawDocument } from "../scenarios/documents/layout.js";
import { documentProblems } from "../scenarios/families/checkRecipe.js";
import { source, type Family, type Source } from "../scenarios/families/family.js";
import { familyDocument } from "../scenarios/families/familyDocuments.js";
import { FORM_TYPES, formType } from "../scenarios/families/formTypes.js";
import { pay } from "../scenarios/families/pay.js";

const months = Array.from({ length: 12 }, () => ({
  enrollmentPremium: 912.4,
  slcspPremium: 1048.15,
  advancePayment: 610,
}));
/* January to December of a Form 1099-K. */
const twelve = [3110.25, ...Array.from({ length: 10 }, () => 4000), 5000.5];
const year = { enrollmentPremium: 10_948.8, slcspPremium: 12_577.8, advancePayment: 7320 };
const sale = {
  description: "120 sh Plumbline Tools Inc.",
  quantity: 120,
  dateAcquired: "03/14/2022",
  dateSold: "09/18/2025",
  proceeds: 8412.6,
  costBasis: 6120.35,
};
const k1Boxes = [
  { box: "1", amount: 14_210 },
  { box: "5", amount: 318 },
  { box: "20", code: "Z" },
];

/* One of each kind, with the keys of its facts. */
/* What an entity adds in its own words: a state's amounts and a footnote longer than a line. */
const supplement = [
  {
    heading: "California Schedule K-1 (565) equivalent",
    lines: [
      { text: "Ordinary income from California sources", amount: 1204 },
      {
        text: "The partnership paid no elective tax for 2025. A partner who lives outside California may still have to file there for the income above, and the partnership does not withhold for it.",
      },
    ],
  },
];

const SAMPLES: Array<[Source, keys: string[]]> = [
  [
    source("w-2", "marrowfield", {
      thisYear: {
        ...pay("thisYear", { gross: 91_200, pretax: 2340, deferred: 5472, state: "CA" }),
        box2: 10_214.36,
        box17: 4120.5,
      },
    }),
    ["employer.marrowfield-supply-co"],
  ],
  [
    source("1099-int", "first-prairie", {
      thisYear: { box1: 1688.41, box2: 25, box3: 120, box4: 40.5, box8: 310.2 },
    }),
    ["account.first-prairie-bank.interest"],
  ],
  [
    source("1099-div", "stonequay", {
      thisYear: {
        box1a: 2410.18,
        box1b: 1902.77,
        box2a: 640.02,
        box5: 88.1,
        box7: 31.4,
        box8: "Norway",
      },
    }),
    ["account.stonequay-securities-llc.dividends"],
  ],
  [
    source("consolidated", "harrowick", {
      thisYear: {
        dividends: { box1a: 1204.5, box1b: 1100.25 },
        interest: { box1: 88.12 },
        sales: [{ trade: { tradeId: "hr-1", ...sale }, box: "partII.boxD" }],
      },
    }),
    [
      "account.harrowick-brokerage-services-llc.dividends",
      "account.harrowick-brokerage-services-llc.interest",
      "account.harrowick-brokerage-services-llc.trades.hr-1",
    ],
  ],
  [
    source("1099-da", "coinhollow", {
      thisYear: {
        sales: [
          {
            trade: { tradeId: "btc-1", ...sale, description: "Bitcoin", quantity: 0.0814 },
            box: "partII.boxK",
            code: "4H95J0R2X",
          },
        ],
      },
    }),
    ["account.coinhollow-exchange-inc.trades.btc-1"],
  ],
  [
    source("1099-b-futures", "vellacott", {
      thisYear: { box8: 9120.5, box9: -410, box10: 230.75, box11: 9761.25 },
    }),
    ["account.vellacott-brokerage-inc.section_1256"],
  ],
  [
    source(
      "1099-r",
      "ashlarton",
      {
        thisYear: {
          box1: 24_000,
          box2a: 24_000,
          box2b: { taxableAmountNotDetermined: true },
          box4: 2400,
          box7: "7",
          box7IraSepSimple: true,
        },
      },
      { to: "spouse" },
    ),
    ["payer.ashlarton-retirement-trust-company.distributions.spouse-code-7-ACCOUNT"],
  ],
  [
    source(
      "ssa-1099",
      "ssa",
      {
        thisYear: {
          ...{ box3: 28_440, box4: 0, box5: 28_440, box6: 2844 },
          paidForLastYear: 6120,
          onRecordOf: "spouse",
        },
      },
      { to: "Ivy" },
    ),
    ["payer.ssa.social_security"],
  ],
  [
    source("1099-nec", "dunmere", { thisYear: { box1: 18_250 } }),
    ["payer.tin-00-0090016.1099nec.ACCOUNT"],
  ],
  [
    source("1099-misc", "sorrel-fork", { thisYear: { box2: 41_306.22, box16: 12.5 } }),
    ["account.sorrel-fork-operating-llc.misc"],
  ],
  [
    source("1099-g", "state-benefits", { thisYear: { box1: 9900, box4: 990, box10a: "CA" } }),
    ["payer.tin-00-0090042.1099g.ACCOUNT"],
  ],
  [
    source("1099-k", "swiftlark", {
      thisYear: { box1a: 48_110.75, box1b: 12_004, box2: "5814", box3: 1204, months: twelve },
    }),
    ["payer.tin-00-0090043.1099k.ACCOUNT"],
  ],
  [
    source(
      "1099-q",
      "beacon-acre",
      { thisYear: { box1: 14_800, box2: 3920.5, box3: 10_879.5, box5b: true } },
      { to: "Ivy" },
    ),
    [],
  ],
  [
    source("1099-s", "keystile", {
      thisYear: { box1: "2025-06-30", box2: 512_000, box3: "77 Test Orchard Lane, Round Rock, TX" },
    }),
    ["payer.keystile-title-escrow-co.1099s.ACCOUNT"],
  ],
  [
    source("1099-sa", "clearfern", { thisYear: { box1: 1840.22, box3: "1", box5: "HSA" } }),
    ["account.clearfern-health-savings-bank.hsa_distributions.code-1"],
  ],
  [
    source("w-2g", "silver-juniper", {
      thisYear: { box1: 6200, box2: "05/17/2025", box3: "Slot machine", box4: 1488 },
    }),
    ["payer.tin-00-0090045.w2g.05-17-2025-620000"],
  ],
  [
    source("1098", "cedar-gate", {
      thisYear: { box1: 17_204.61, box2: 402_118.3, box3: "08/12/2021", box7SameAddress: true },
    }),
    [
      "mortgage.interest_form_1098",
      "mortgage.outstanding_principal_form_1098",
      "mortgage.origination_date_form_1098",
    ],
  ],
  [
    source("1098-e", "penwick", { thisYear: { box1: 1920.44 } }),
    ["lender.penwick-student-loan-servicing-llc.student_loan_interest"],
  ],
  [
    source(
      "1098-t",
      "wexcombe",
      { thisYear: { box1: 11_400, box5: 4000, box8: true } },
      { to: "Ivy" },
    ),
    ["payer.wexcombe-college.1098t.ivy"],
  ],
  [
    source("1095-a", "meadowfern", {
      thisYear: {
        marketplaceId: "CA-90-0001",
        policyNumber: "MF-2025-00417",
        policyStartDate: "01/01/2025",
        policyEndDate: "12/31/2025",
        coveredIndividuals: [
          {
            name: "Nora Sample",
            ssn: "400-00-9560",
            dob: "02/11/1981",
            startDate: "01/01/2025",
            endDate: "12/31/2025",
          },
        ],
        months,
        annualTotals: year,
      },
    }),
    ["marketplace.ca-90-0001.1095a.mf-2025-00417"],
  ],
  [
    source("3921", "tarnbrook", {
      thisYear: { box1: "02/01/2021", box2: "05/15/2025", box3: 4.2, box4: 31.75, box5: 800 },
    }),
    ["employer.tarnbrook-software-inc.iso_exercise.2025-05-15"],
  ],
  [
    source("k-1-1065", "thornlake-i", {
      thisYear: { boxes: k1Boxes, percentsAtStart: { profitPercent: 2.5 }, supplement },
    }),
    ["k1.partnership.thornlake-partners-fund-i-lp"],
  ],
  [
    source("k-1-1120-s", "brackenhall", {
      thisYear: {
        boxes: k1Boxes.slice(0, 1),
        supplement,
        totalShares: { atStart: 1000, atEnd: 1200 },
      },
    }),
    ["k1.s_corporation.brackenhall-energy-llc"],
  ],
  [
    source("k-1-1041", "harrowick-equity", {
      thisYear: { boxes: k1Boxes.slice(0, 2), supplement },
    }),
    ["k1.trust.harrowick-private-equity-partners-lp"],
  ],
  [
    source("care-statement", "pebblewick", {
      thisYear: { amountPaid: 9400, householdEmployee: false },
    }),
    ["dependent_care.provider.pebblewick-preschool-inc"],
  ],
];

SAMPLES.push([
  source("foreign-account", "fjellvik", {
    thisYear: {
      currency: "NOK",
      monthEnd: [
        81_000, 81_400, 81_800, 82_100, 90_500, 90_900, 88_000, 88_300, 88_600, 88_900, 89_200,
        91_040.5,
      ],
      interest: [
        { date: "06/30/2025", amount: 1210.4 },
        { date: "12/31/2025", amount: 1340.1, taxWithheld: 134 },
      ],
    },
  }),
  ["account.fjellvik-sparebank-asa.foreign_asset", "account.fjellvik-sparebank-asa.interest"],
]);

const family: Family = {
  name: "samples",
  number: 24,
  story: "",
  taxpayer: { first: "Nora", last: "Sample", dob: "02/11/1981", occupation: "Tester" },
  spouse: { first: "Ruben", last: "Sample", dob: "09/02/1959", occupation: "Retired" },
  dependents: [{ first: "Ivy", last: "Sample", dob: "05/20/2006", relationship: "Daughter" }],
  phone: "512-555-0174",
  address: {
    street: "88 Sample Thicket Lane",
    city: "Round Rock",
    state: "TX",
    zip: "78664",
  },
  filingStatus: "married_filing_jointly",
  sources: [],
  answers: [],
  lastYear: { form1040: {} },
};

describe("the kinds of documents of a family", () => {
  it("keep out of the facts what only the paper says", () => {
    const k1s = SAMPLES.map(([from]) => from).filter(({ form }) => form.startsWith("k-1"));
    expect(k1s).toHaveLength(3);
    for (const from of k1s) {
      const [[, , value] = []] = familyDocument(family, from, "thisYear")!.facts;
      expect(value).not.toHaveProperty("supplement");
      expect(value).not.toHaveProperty("percentsAtStart");
      expect(value).not.toHaveProperty("totalShares");
    }
    const factOf = (form: string) =>
      familyDocument(family, SAMPLES.find(([from]) => from.form === form)![0], "thisYear")!
        .facts[0]![2];
    expect(factOf("1099-div")).not.toHaveProperty("box8");
    expect(factOf("1099-k")).not.toHaveProperty("months");
    expect(Object.keys(factOf("ssa-1099") as object).sort()).toEqual([
      ...["box3", "box4", "box5", "box6", "payerName"],
    ]);
  });

  it("each have a sample here", () => {
    expect(SAMPLES.map(([{ form }]) => form).sort()).toEqual(Object.keys(FORM_TYPES).sort());
  });

  describe.each(SAMPLES.map(([from, keys]) => [from.form, from, keys] as const))(
    "%s",
    (form, from, keys) => {
      it("records the facts of the app's reader", () => {
        const { facts, parties } = familyDocument(family, from, "thisYear")!;
        const read = facts.map(([, key]) => key.replace(parties.accountNumber ?? "", "ACCOUNT"));
        expect(read).toEqual(keys);
      });

      it.each(Object.keys(formType(form).layouts))(
        "shows each value in layout %s",
        async (name) => {
          const chosen = { ...from, options: { ...from.options, layout: name } };
          const document = familyDocument(family, chosen, "thisYear")!;
          const { layout, value, parties, taxYear } = document;
          const draw = () => drawDocument(layout, value, parties, taxYear);
          expect(documentProblems(document, (await draw()).drawn)).toEqual([]);
          expect(await notRecorded(draw, parties)).toEqual([]);
        },
      );
    },
  );
});

describe("the words of a form", () => {
  async function wordsOf(from: Source, state = "TX"): Promise<string> {
    const home: Family = { ...family, address: { ...TEXAS, state } };
    const { layout, value, parties, taxYear } = familyDocument(home, from, "thisYear")!;
    const spy = vi.spyOn(PDFPage.prototype, "drawText");
    try {
      await drawDocument(layout, value, parties, taxYear);
      return spy.mock.calls.map(([text]) => text).join(" ");
    } finally {
      spy.mockRestore();
    }
  }

  it("speak of the refund when a Form 1099-G has no unemployment", async () => {
    const letter = (boxes: object) =>
      source("1099-g", "state-benefits", { thisYear: boxes }, { layout: "mailer" });
    const refund = await wordsOf(letter({ box2: 420, box3: "2024" }));
    expect(refund).toMatch(/Because you received a refund/);
    expect(refund).not.toMatch(/Because you received unemployment/);
    expect(await wordsOf(letter({ box1: 9900 }))).toMatch(/Because you received unemployment/);
  });

  it("name California's child care form in California alone", async () => {
    const care = source("care-statement", "pebblewick", {
      thisYear: { amountPaid: 9400, householdEmployee: false },
    });
    expect(await wordsOf(care, "CA")).toMatch(/FTB 3506/);
    expect(await wordsOf(care)).not.toMatch(/FTB 3506/);
  });

  it("name the executor of an estate and the trustee of a trust", async () => {
    const k1 = (isEstate: boolean) =>
      source("k-1-1041", "ashlarton", { thisYear: { boxes: [], isEstate } });
    expect(await wordsOf(k1(true))).toMatch(/Executor/);
    expect(await wordsOf(k1(false))).toMatch(/Trustee/);
  });

  it("split a benefit that was partly due for the year before", async () => {
    const words = await wordsOf(
      source("ssa-1099", "ssa", {
        thisYear: { box3: 28_440, box4: 0, box5: 28_440, paidForLastYear: 6120 },
      }),
    );
    expect(words).toMatch(/Benefits for 2025 \$22,320.00 Paid in 2025 for 2024 \$6,120.00/);
  });
});
