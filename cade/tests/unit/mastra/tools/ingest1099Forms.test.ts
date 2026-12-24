import { RequestContext } from "@mastra/core/request-context";
import {
  caScheduleCaAdditionKey,
  makeChildInvestmentIncomeFactKey,
  makeDependentFactKey,
  makeDividendFactKey,
  type TaxFactRow,
} from "@openreturn/engine/facts";
import { loadScenario } from "@openreturn/engine/scenarios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TaxFact } from "../../../../src/mastra/db/taxFacts";
import type { CadeRequestContext } from "../../../../src/mastra/server/requestContext";
import { recordChildInvestmentAnswers } from "../../../../src/mastra/tools/entities/ingestChild1099";
import { ingest1099Div, ingest1099Int } from "../../../../src/mastra/tools/ingest/ingest1099Forms";

/* An in-memory tax_facts table: rows in the order recorded, read newest first. */
const store: TaxFactRow[] = [];

const toRow = (fact: TaxFact): TaxFactRow => ({
  id: fact.id,
  userId: fact.userId,
  taxYear: fact.taxYear,
  category: fact.category,
  key: fact.key,
  value: fact.value,
  sourceNote: fact.sourceNote ?? null,
  createdAt: String(store.length).padStart(6, "0"),
});

vi.mock("../../../../src/mastra/db/taxFacts", async (original) => ({
  newestFacts: (await original<typeof import("../../../../src/mastra/db/taxFacts")>()).newestFacts,
  recordFact: async (_scope: unknown, fact: TaxFact) => void store.push(toRow(fact)),
  recordPlannedFacts: async (_scope: unknown, plan: () => Promise<{ facts: TaxFact[] }>) => {
    const planned = await plan();
    planned.facts.forEach((fact) => store.push(toRow(fact)));
    return planned;
  },
  listFacts: async (_scope: unknown, opts: { category?: string }) =>
    [...store].reverse().filter((row) => !opts.category || row.category === opts.category),
  listFactsByKeys: async (_scope: unknown, _year: number, keys: string[]) =>
    keys.flatMap((key) => store.filter((row) => row.key === key).slice(-1)),
}));

vi.mock("../../../../src/mastra/tools/core/userContext", () => ({
  requireUserContext: async () => ({
    scope: { userId: "u", filingId: "f" },
    userId: "u",
    filingId: "f",
  }),
}));

/* The user identity userMiddleware would have set; the tools' schema requires it. */
const context = {
  requestContext: new RequestContext<CadeRequestContext>([
    ["userId", "u"],
    ["userEmail", "u@example.test"],
  ]),
};

type Execute = { execute: (input: unknown, context: unknown) => Promise<Record<string, unknown>> };
const run = (tool: unknown, input: object) =>
  (tool as Execute).execute({ year: 2025, ...input }, context);

const latest = (key: string) => [...store].reverse().find((row) => row.key === key)?.value;

const seedDependent = (dependentSlug: string) =>
  store.push(
    toRow({
      id: "d",
      userId: "u",
      filingId: "f",
      taxYear: 2025,
      category: "dependents",
      key: makeDependentFactKey(dependentSlug),
      value: {},
    }),
  );

const scenarioValue = async (scenario: string, key: string) =>
  (await loadScenario(scenario)).facts.find((fact) => fact.key === key)?.value;

beforeEach(() => {
  store.length = 0;
});

describe("ingest-1099-div", () => {
  it("records box 7 in the dividend fact as galad's facts hold it", async () => {
    await run(ingest1099Div, {
      accountSlug: "larchmont-international",
      payer: { name: "Larchmont International Index Fund", tin: "00-0011160" },
      box1a: 28640,
      box1b: 23915.4,
      box2a: 1240,
      box7: 2436.85,
    });
    const key = makeDividendFactKey("larchmont-international");
    expect(latest(key)).toEqual(await scenarioValue("galad", key));
  });
});

/*
 * California's answer is about all the tax-exempt interest (Schedule CA line 2
 * column C), so a form with more of it, or less, makes the answer stale.
 */
describe("California's answer about tax-exempt interest, given before a form came in", () => {
  const CALIFORNIA = caScheduleCaAdditionKey("2b");
  const payer = { name: "Cobalt Direct", tin: "00-0000442" };
  const answer = (value: unknown) =>
    store.push(
      toRow({
        id: "ca",
        userId: "u",
        filingId: "f",
        taxYear: 2025,
        category: "state_local_tax",
        key: CALIFORNIA,
        value,
      }),
    );

  it.each([
    [ingest1099Int, { box1: 40, box8: 6000 }, { box8: 6100 }],
    [ingest1099Int, { box8: 6000 }, { box8: 6000, box13: 200 }],
    [ingest1099Div, { box1a: 100, box12: 9000 }, { box12: 0 }],
  ])(
    "is taken back and asked again, for a new form and a corrected one",
    async (tool, ...forms) => {
      let corrects: string | undefined;
      for (const boxes of forms) {
        answer(0);
        const { askAgain, factKey } = await run(tool, { payer, ...boxes, corrects });
        corrects = factKey as string;
        expect(askAgain).toEqual([CALIFORNIA]);
        expect(latest(CALIFORNIA)).toBeNull();
      }
      expect(store.filter((row) => row.key === CALIFORNIA).at(-1)?.category).toBe(
        "state_local_tax",
      );
    },
  );

  it("stands when the form has none, or is read again with the same amount", async () => {
    const { factKey: corrects } = await run(ingest1099Int, { payer, box8: 6000 });
    answer(6000);
    const unchanged = [
      await run(ingest1099Int, { payer, box1: 12, box8: 6000, corrects }),
      await run(ingest1099Div, { payer, box1a: 100, box12: 0 }),
    ];
    expect(unchanged.map((result) => result.askAgain)).toEqual([undefined, undefined]);
    expect(latest(CALIFORNIA)).toBe(6000);
  });

  it("is not recorded when no one gave it", async () => {
    expect((await run(ingest1099Int, { payer, box8: 6000 })).askAgain).toBeUndefined();
    expect(store.map((row) => row.key)).not.toContain(CALIFORNIA);
  });
});

/* verin's docs/01-1099-int-lucia.pdf and docs/02-1099-div-lucia.pdf, as printed. */
const LUCIA = "lucia-castellanos";
const luciaInterest = {
  payer: { name: "Capitol Mall Securities", tin: "00-0006131" },
  dependentSlug: LUCIA,
  box1: 1240,
  box8: 900,
};
const luciaDividends = {
  payer: { name: "Sierra Crest Growth Fund", tin: "00-0006132" },
  dependentSlug: LUCIA,
  box1a: 3150,
  box1b: 2400,
  box2a: 760,
};
const luciaAnswers = {
  dependentSlug: LUCIA,
  estimatedTaxPaid: false,
  californiaEstimatedTaxPaid: false,
  hadOtherIncome: false,
  taxExemptInterestTaxedByCalifornia: 600,
};

describe("a child's 1099-INT and 1099-DIV", () => {
  const childKey = makeChildInvestmentIncomeFactKey(LUCIA);

  it("adds the child's forms and the answers into the child's fact as verin's facts hold it", async () => {
    seedDependent(LUCIA);
    await run(ingest1099Int, luciaInterest);
    await run(recordChildInvestmentAnswers, luciaAnswers);
    const result = await run(ingest1099Div, luciaDividends);
    expect(result.factKey).toBe(childKey);
    expect(latest(childKey)).toEqual(await scenarioValue("verin", childKey));
  });

  it("gives the same fact in another order, and a form read twice counts once", async () => {
    seedDependent(LUCIA);
    await run(ingest1099Div, luciaDividends);
    await run(ingest1099Int, luciaInterest);
    await run(recordChildInvestmentAnswers, luciaAnswers);
    await run(ingest1099Int, luciaInterest);
    expect(latest(childKey)).toEqual(await scenarioValue("verin", childKey));
  });

  /* ftb-pub-1001-2025::sec::nontaxable-combat-pay-election::b04 */
  it("asks for the other states' part of a fund that passes the 50% rule", () => {
    const { shape } = recordChildInvestmentAnswers.inputSchema as unknown as {
      shape: Record<string, { description?: string }>;
    };
    expect(shape.taxExemptInterestTaxedByCalifornia?.description).toMatch(
      /at least 50% .*: then only the part from other states' bonds/,
    );
  });

  it("takes the California answer back when the child's tax-exempt interest changes", async () => {
    const ANSWER = "taxExemptInterestTaxedByCalifornia";
    seedDependent(LUCIA);
    await run(recordChildInvestmentAnswers, { ...luciaAnswers, [ANSWER]: 0 });
    // Given before any form: 0 does not count the 900 of this one.
    expect((await run(ingest1099Int, luciaInterest)).askAgain).toEqual([ANSWER]);
    expect(latest(childKey)).not.toHaveProperty(ANSWER);
    expect(latest(childKey)).toMatchObject({ hadOtherIncome: false, taxExemptInterest: 900 });
    await run(recordChildInvestmentAnswers, luciaAnswers);
    expect((await run(ingest1099Div, luciaDividends)).askAgain).toBeUndefined();
    expect(latest(childKey)).toEqual(await scenarioValue("verin", childKey));
    // A second form, a corrected one: each changes the total.
    const corrects = `dependent.${LUCIA}.form_1099_div.sierra-crest-growth-fund`;
    const corrected = { ...luciaDividends, box12: 50, corrects };
    expect((await run(ingest1099Div, corrected)).askAgain).toEqual([ANSWER]);
    await run(recordChildInvestmentAnswers, { ...luciaAnswers, [ANSWER]: 650 });
    const first = { ...luciaDividends, corrects };
    expect((await run(ingest1099Div, first)).askAgain).toEqual([ANSWER]);
  });

  it("records nothing on the parents' accounts", async () => {
    seedDependent(LUCIA);
    await run(ingest1099Int, luciaInterest);
    expect(store.filter((row) => row.category === "investment_income")).toEqual([]);
  });

  it("carries box 3 as U.S. obligation interest, as tomas's facts hold it", async () => {
    const juniper = "juniper-albrecht";
    seedDependent(juniper);
    await run(recordChildInvestmentAnswers, {
      dependentSlug: juniper,
      estimatedTaxPaid: false,
      californiaEstimatedTaxPaid: false,
      hadOtherIncome: false,
    });
    await run(ingest1099Int, {
      payer: { name: "Grand Lake Brokerage", tin: "00-0007131" },
      dependentSlug: juniper,
      box1: 1800,
      box3: 1600,
    });
    await run(ingest1099Div, {
      payer: { name: "Redwood Dividend Fund", tin: "00-0007132" },
      dependentSlug: juniper,
      box1a: 1900,
      box1b: 1500,
    });
    const key = makeChildInvestmentIncomeFactKey(juniper);
    expect(latest(key)).toEqual(await scenarioValue("tomas", key));
  });

  it("names the boxes Form 8814 does not take", async () => {
    seedDependent(LUCIA);
    const result = await run(ingest1099Div, { ...luciaDividends, box7: 12 });
    expect(result.boxesNotOnChildFact).toEqual(["box7"]);
  });

  it("refuses a child with no dependent fact and records nothing", async () => {
    await expect(run(ingest1099Int, luciaInterest)).rejects.toThrow(/record-dependent first/);
    expect(store).toEqual([]);
  });
});
