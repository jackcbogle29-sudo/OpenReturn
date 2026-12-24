/* Last year's return as facts and as a PDF: both come from the 2024 documents. */

import { describe, expect, it } from "vitest";
import { PRIOR_YEAR_RETURN_KEYS } from "../../src/facts/index.js";
import { lastYearProblems } from "../scenarios/families/checkLastYear.js";
import { defineFamily } from "../scenarios/families/defineFamily.js";
import { source, type Family, type FamilyScenario } from "../scenarios/families/family.js";
import { return2024Input } from "../scenarios/families/lastYearFacts.js";
import { pay } from "../scenarios/families/pay.js";
import { return2024Pdf } from "../scenarios/families/return2024.js";
import {
  payers2024,
  readDocuments,
  type Payer2024,
} from "../scenarios/families/return2024Documents.js";

const loan = (box1: number) => ({ box1, box2: 200_000, box3: "05/01/2019" });

/* A salary, a bank, a broker with one sale, a fund and an account in Norway. */
const FAMILY: Family = {
  name: "samples",
  number: 24,
  story: "",
  taxpayer: { first: "Nora", last: "Sample", dob: "02/11/1981", occupation: "Tester" },
  phone: "512-555-0174",
  address: { street: "88 Sample Thicket Lane", city: "Round Rock", state: "TX", zip: "78664" },
  filingStatus: "single",
  sources: [
    source("w-2", "larkmoor", {
      lastYear: { ...pay("lastYear", { gross: 91_200 }), box2: 10_214.36 },
    }),
    source("1099-int", "first-prairie", { lastYear: { box1: 940.6 } }),
    source("consolidated", "harrowick", {
      lastYear: {
        dividends: { box1a: 1204.5, box1b: 1100.25 },
        sales: [
          {
            trade: {
              ...{ tradeId: "q-1", description: "40 sh QUARRY PEAK", quantity: 40 },
              ...{ dateAcquired: "04/02/2019", dateSold: "06/03/2024" },
              ...{ proceeds: 5000, costBasis: 3200 },
            },
            box: "partII.boxE",
          },
        ],
      },
    }),
    source("k-1-1065", "thornlake-i", { lastYear: { boxes: [{ box: "5", amount: 317.6 }] } }),
    source("foreign-account", "fjellvik", {
      lastYear: {
        currency: "NOK",
        monthEnd: Array.from({ length: 12 }, () => 80_000),
        interest: [{ date: "12/31/2024", amount: 2250 }],
        interestInDollars: 210.6,
      },
    }),
    source("1098", "cedar-gate", { thisYear: loan(4000) }),
    source("1098", "winterbourne", { thisYear: loan(9000) }, { late: true }),
  ],
  answers: [],
  lastYear: {
    form1040: {
      ...{ line1z: 91_200, line2b: 1469, line3a: 1100, line3b: 1205, line7: 1800, line9: 95_674 },
      ...{ line11: 95_674, line12: 14_600, line15: 81_074, line16: 12_687, line22: 12_687 },
      ...{ line24: 12_687, line25d: 10_214, line37: 2473 },
    },
    scheduleD: { line15: 1800, line16: 1800 },
    foreignAccount: "Norway",
    copiesInPacket: true,
  },
};
const scenario = defineFamily(FAMILY, { files: [], lines: {} }, { mustAsk: [], mustNotAsk: [] });
const recurringIn = ({ facts }: FamilyScenario) =>
  facts.find(({ key }) => key === PRIOR_YEAR_RETURN_KEYS.recurringSources)?.value;

describe("the 2024 return of a family", () => {
  it("adds up: a total adds the cents and rounds once", () => {
    expect(lastYearProblems(FAMILY)).toEqual([]);
  });

  it("names the payers of the 2024 documents", () => {
    expect(recurringIn(scenario)).toMatchObject({
      interestPayers: [
        { name: "First Prairie Bank", amount: 941 },
        { name: "Fjellvik Sparebank ASA", amount: 211 },
        { name: "From K-1: Thornlake Partners Fund I LP", amount: 318 },
      ],
      dividendPayers: [{ name: "Harrowick Brokerage Services LLC", amount: 1205 }],
      w2Employers: [{ name: "Larkmoor Instruments Inc.", ein: "00-0090001", amount: 91_200 }],
      hasForeignAccounts: true,
    });
  });

  it("names payers only when one kind is over $1,500: Schedule B lists them", () => {
    const bank = (name: string, box1: number) =>
      ["investment_income", `account.${name}.interest`, { payerName: name, box1 }] as const;
    const small = readDocuments([bank("a", 900), bank("b", 600)]);
    expect(payers2024(small).interestPayers).toEqual([]);
    const large = readDocuments([bank("a", 900), bank("b", 601)]);
    expect(payers2024(large).interestPayers).toEqual([
      { name: "a", amount: 900 },
      { name: "b", amount: 601 },
    ]);
  });
});

describe("the 2024 return as a PDF", () => {
  const PACKET: Family = { ...FAMILY, lastYear: { ...FAMILY.lastYear, packet: {} } };
  async function printed(): Promise<Map<string, string>> {
    const { drawn } = await return2024Pdf(return2024Input(PACKET)!);
    return new Map(drawn.map(({ field, text }) => [field, text]));
  }

  it("adds with the cents and rounds the total", async () => {
    const page = await printed();
    const rows = [0, 1, 2].map((row) => page.get(`recurring_sources.interestPayers.${row}.amount`));
    expect([...rows, page.get("schedule_b.line2")]).toEqual(["941", "211", "318", "1,469"]);
  });

  it("prints the payers that the facts name", async () => {
    const page = await printed();
    const recurring = recurringIn(scenario) as Record<string, Payer2024[]>;
    for (const list of ["interestPayers", "dividendPayers"]) {
      for (const [index, { name, amount }] of recurring[list]!.entries()) {
        const row = `recurring_sources.${list}.${index}`;
        expect(page.get(`${row}.name`)).toBe(name);
        expect(page.get(`${row}.amount`)).toBe(amount.toLocaleString("en-US"));
      }
    }
    expect(page.get("schedule_b.line7b")).toBe("Norway");
  });

  it("puts a sale in the box that its broker's statement gave it", async () => {
    const page = await printed();
    expect(page.get("schedule_d.line9.h")).toBe("1,800");
    /* The broker's description has the count already. */
    expect(page.get("form_8949.q-1.description")).toBe("40 sh QUARRY PEAK");
  });
});

describe("two Forms 1098", () => {
  it("add up to the one fact that the app holds", () => {
    const loanFacts = (facts: FamilyScenario["facts"]) =>
      facts.filter(({ key }) => key.startsWith("mortgage.")).map(({ value }) => value);
    expect(loanFacts(scenario.early)).toEqual([4000, 200_000, "05/01/2019"]);
    expect(loanFacts(scenario.facts)).toEqual([13_000, 200_000, "05/01/2019"]);
  });
});
