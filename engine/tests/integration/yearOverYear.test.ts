/*
 * The year-over-year check on whole returns. Each scenario's 2025 return is
 * written down as the 2024 return of the same people (helpers/mirrorLastYear.ts):
 *
 * - the same year twice, and an ordinary year: a question is a false alarm;
 * - one document taken out of 2025: the check must find it;
 * - "not sure" to every question: the draft is never locked.
 *
 * The everyday run takes a fixed sample of the scenarios. All of them:
 * YEAR_OVER_YEAR_FULL=1 npx vitest run tests/integration/yearOverYear.test.ts
 */

import { setImmediate } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import {
  evaluateScenario,
  pendingInputs,
  priorYearWorkpaper,
  readyToFile,
  yearOverYear,
  yearOverYearItems,
  type EvaluatedScenario,
} from "../../src";
import { JOINT_SPLIT_ITEM_ID, PRIOR_YEAR_RETURN_KEYS, type TaxFactRow } from "../../src/facts";
import { kindOfDocument, ordinaryYear } from "../helpers/lastYearVariants";
import { besideLastYear, mirrorLastYear } from "../helpers/mirrorLastYear";
import { notSure } from "../helpers/twoYears";
import { loadScenario, scenarioNames } from "../scenarios";

const FULL = process.env.YEAR_OVER_YEAR_FULL === "1";
const SAMPLE = 40;

const all = scenarioNames();
const names = FULL ? all : all.filter((_, index) => index % Math.ceil(all.length / SAMPLE) === 0);

/* Each deducted California tax last year and had a refund of it, with no Form 1099-G on file. */
const TRUE_ALARMS: Record<string, string[]> = {
  jisao: ["carry.state_refund"],
  kari: ["carry.state_refund"],
  morgase: ["carry.state_refund"],
  narg: ["carry.state_refund"],
};

/*
 * What the check does not find, in every scenario. Under $300 of interest or
 * dividends with no Schedule B, which names no payer, or beside what the same
 * broker still shows; a fund that paid only capital gains; a tax-free rollover;
 * one form of a payer whose other forms still show more than 70% of what it
 * paid; and a rental whose sale is on file.
 */
const MISSED: Record<string, string[]> = {
  abernall: ["account.copperline-savings-bank.interest"],
  ashgrove: ["account.stonequay-securities-llc.interest"],
  bera: ["account.saipan-savings.interest"],
  birchenough: ["account.tallowfield-federal-credit-union.interest"],
  carter: ["account.example-reit-fund.dividends"],
  castellmare: ["account.vellacott.interest"],
  cobblewick: ["account.larkspindle-credit-union.interest"],
  ferrowmere: ["account.first-prairie-bank.interest"],
  haverstock: ["account.gulf-reach-joint.interest"],
  hollowell: ["account.harrowick-brokerage-services-llc.interest"],
  jordan: [
    "account.example-broker.interest",
    "payer.example-retirement-trust-company.distributions.code-h",
  ],
  kestrelline: ["account.mossgate-credit-union.interest", "account.juniper-flat-bank.interest"],
  lindenvale: ["account.stonequay-securities-llc.interest"],
  mahan: ["account.schwab_int.interest"],
  melaine: ["account.blackland-prairie.interest"],
  merrisloane: ["account.stonequay-securities-llc.interest"],
  oldacre: ["account.harrowick.interest"],
  porter: ["account.pacific-savings.interest"],
  quillfeather: ["account.vellacott-brokerage-inc.interest"],
  rosingdale: ["rental.property.juneberry"],
  "tcb-ca-004": ["account.ally-bank.interest"],
  "tcb-ca-007": [
    "account.etrade.dividends",
    "payer.charles-schwab.distributions.code-1",
    "payer.charles-schwab.distributions.code-2",
  ],
  "tcb-us-007": ["account.ibm.dividends"],
  wren: ["payer.plainsman-retirement.distributions.code-g"],
  wyndlemoor: ["payer.ashlarton-retirement-trust-company.distributions.code-4-0410-868181"],
  zellmarch: [
    "account.first-prairie-conrad.interest",
    "account.alderstone-beatrix.interest",
    "account.copperline-beatrix.interest",
  ],
};

const SINGLE = "alex";
/* $9,000 of last year's overpayment was applied to this year. */
const jointReturn = (value: { lines: object }) => ({
  ...value,
  filingStatus: "married_filing_jointly",
  lines: { ...value.lines, line36: 9_000 },
});

async function pairOf(name: string, seed?: number) {
  /* An evaluation never yields, and vitest gives up on a worker that is silent for a minute. */
  await setImmediate();
  const { facts, decisions } = await loadScenario(name);
  const evaluated = (rows: TaxFactRow[]): EvaluatedScenario =>
    evaluateScenario({ filing: { id: name, taxYear: 2025 }, facts: rows, decisions });
  /* With a 2024 return that is on file: it says how much of lindenvale's state refund is income. */
  const mirrored = mirrorLastYear(evaluated(facts));
  const last = seed === undefined ? mirrored : ordinaryYear(mirrored, seed);
  return { own: besideLastYear(facts, last), last, evaluated };
}

const asked = (scenario: EvaluatedScenario): string[] =>
  yearOverYear(scenario).questions.flatMap(({ ids }) => ids);

describe("last year's return is this year's", () => {
  it.each(names)("%s asks nothing", async (name) => {
    const { own, last, evaluated } = await pairOf(name);
    expect(asked(evaluated([...own, ...last]))).toEqual(TRUE_ALARMS[name] ?? []);
  });
});

describe("an input of this return is still pending", () => {
  /* A document that comes for the input can answer the question too. Nothing files before both are settled. */
  it("asks about last year as soon as the last one is stated", async () => {
    const { own, last, evaluated } = await pairOf("jisao");
    const waiting = evaluated([...own.filter(({ key }) => key !== "charitable.cash"), ...last]);
    expect(pendingInputs(waiting).pendingFacts).toEqual(["charitable.cash"]);
    expect(yearOverYear(waiting)).toMatchObject({ settled: false, questions: [] });
    expect(asked(evaluated([...own, ...last]))).toEqual(["carry.state_refund"]);
  });
});

describe("an ordinary year", () => {
  it("asks about few returns", async () => {
    const noisy: string[] = [];
    for (const [index, name] of names.entries()) {
      const { own, last, evaluated } = await pairOf(name, index + 7);
      if (asked(evaluated([...own, ...last])).length > 0) noisy.push(name);
    }
    /* Each amount moves by up to 30%: a second Form W-2 that is 20% lower is worth its question. */
    expect(noisy.length).toBeLessThanOrEqual(names.length * 0.05);
  }, 600_000);
});

describe("a document is missing", () => {
  it.each(names)(
    "%s: the check finds it, and an answer opens the draft",
    async (name) => {
      const { own, last, evaluated } = await pairOf(name);
      const before = new Set(yearOverYearItems(evaluated([...own, ...last])).keys());
      const missed: string[] = [];
      for (const document of own.filter((fact) => kindOfDocument(fact))) {
        const rows = [...own.filter((fact) => fact !== document), ...last];
        const scenario = evaluated(rows);
        const found = [...yearOverYearItems(scenario).keys()].filter((id) => !before.has(id));
        if (found.length === 0) missed.push(document.key);

        const { questions } = yearOverYear(scenario);
        if (questions.length === 0) continue;
        expect(questions.length).toBeLessThanOrEqual(6);
        const answered = evaluated([...notSure(scenario), ...rows]);
        expect(asked(answered)).toEqual([]);
        /* An answer is not an input of the return: nothing else moves. */
        expect(pendingInputs(answered)).toEqual(pendingInputs(scenario));
      }
      expect(missed).toEqual(MISSED[name] ?? []);
    },
    120_000,
  );
});

describe("a joint return last year and a single one this year", () => {
  it("waits for the share, asks for it, and goes on when the taxpayer is not sure", async () => {
    const { own, last, evaluated } = await pairOf(SINGLE);
    const joint = last.map((fact) =>
      fact.key === PRIOR_YEAR_RETURN_KEYS.form1040
        ? { ...fact, value: jointReturn(fact.value as { lines: object }) }
        : fact,
    );
    const rows = [...own, ...joint];
    const waiting = evaluated(rows);
    /* This return has a refund, so no form reads the 2024 tax and its share is not asked. */
    const key = "estimated_tax.prior_year_overpayment_applied";
    expect(pendingInputs(waiting).pendingFacts).toEqual([key]);
    /* The share is pending because of this check, so it does not hold it up. */
    expect(yearOverYear(waiting)).toMatchObject({ settled: true, compared: "all" });
    expect(asked(waiting)).toEqual([JOINT_SPLIT_ITEM_ID]);

    const notDivided = evaluated([...notSure(waiting), ...rows]);
    expect(readyToFile(pendingInputs(notDivided))).toBe(true);
    expect(asked(notDivided)).toEqual([]);
    expect(priorYearWorkpaper(notDivided).warnings.join()).toContain(
      "a CPA must divide them: the federal refund put toward 2025 tax ($9,000).",
    );

    const stated = { ...own[0]!, id: key, category: "estimated_payments", key, value: 0 };
    const divided = evaluated([stated, ...rows]);
    expect(readyToFile(pendingInputs(divided))).toBe(true);
    expect(asked(divided)).toEqual([]);
  });
});
