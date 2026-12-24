import {
  caScheduleCaAdditionKey,
  isK1HoldingFactKey,
  makePartnershipK1FactKey,
  readK1Facts,
  type K1FactValue,
  type PartnershipK1FactValue,
} from "@openreturn/engine/facts";
import { loadScenario } from "@openreturn/engine/scenarios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { call, clearStore, store, valueOf, written } from "./k1ToolStore";

/* Each call evaluates the return: on a busy machine the first one takes seconds. */
vi.setConfig({ testTimeout: 30_000 });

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

const { boxCodeOf, boxLabelOf, ingestScheduleK1 } =
  await import("../../../../src/mastra/tools/ingest/ingestScheduleK1");

const ingest = (input: unknown) => call(ingestScheduleK1, input);

const PART = {
  "1120-S": "sCorporation",
  "1065": "partnership",
  "8865": "foreignPartnership",
  "1041": "trust",
} as const;

/* The tool's input for a K-1 fact: what a model reads off the K-1, in the tool's parts. */
function inputFor(entityId: string, value: K1FactValue) {
  const { form, entityName, entityEin, finalK1, amendedK1, boxes, ...rest } = value;
  const { section199A, moreSection199A, ...own } = rest;
  return {
    year: 2025,
    form,
    entityId,
    entityName,
    entityEin,
    finalK1,
    amendedK1,
    boxes,
    section199A,
    moreSection199A,
    [PART[form]]: own,
  };
}

/* The scenario's K-1 fact, by the scenario's name. */
async function scenarioK1(name: string) {
  const { facts } = await loadScenario(name);
  const [k1] = readK1Facts(facts).k1s;
  const holdingKey = facts.find((fact) => isK1HoldingFactKey(fact.key))!.key;
  const entityId = k1.key.slice(k1.key.lastIndexOf(".") + 1);
  return { k1, entityId, holdingKey };
}

/* A partnership K-1 as the engine's fact holds it; no scenario has one yet. */
const partnershipK1: PartnershipK1FactValue = {
  form: "1065",
  entityName: "Cairhien Builders LP",
  entityEin: "00-0001065",
  finalK1: false,
  amendedK1: false,
  publiclyTraded: false,
  partnerType: "limited",
  profitPercent: 10,
  lossPercent: 10,
  capitalPercent: 10,
  liabilitiesAtEnd: { nonrecourse: 5000, recourse: 0 },
  capitalAccount: { beginning: 40000, currentYearNetIncome: 6000, ending: 46000 },
  boxes: [
    { box: "1", amount: 6000 },
    { box: "5", amount: 120 },
    { box: "20", code: "Z" },
  ],
  section199A: { businessName: "Cairhien Builders LP", qualifiedBusinessIncome: 6000 },
};

/* A fund K-1 with what its statements and its Schedule K-3 say. */
const fundK1: PartnershipK1FactValue = {
  form: "1065",
  entityName: "Amador Trading Partners LP",
  entityEin: "00-0001066",
  partnerType: "limited",
  scheduleK3Attached: true,
  scheduleK3: {
    foreignIncome: [
      { country: "Japan", ordinaryDividends: 2000, qualifiedDividends: 5000, foreignTax: 700 },
      { country: "Ireland", interest: 1000 },
    ],
    relatedDeductions: 120,
    interestExpense: 300,
    totalGrossIncome: 9000,
    otherParts: false,
  },
  boxes: [
    { box: "11", code: "ZZ", amount: 900, kind: "trading", description: "Section 988 gain" },
    { box: "11", code: "ZZ", amount: -300, kind: "short_term_gain" },
    { box: "20", code: "Z" },
  ],
  section199A: { businessName: "Trade A", qualifiedBusinessIncome: 1000, w2Wages: 100 },
  moreSection199A: [{ businessName: "Trade B", qualifiedBusinessIncome: -200, w2Wages: 900 }],
};

beforeEach(clearStore);

describe("ingest-schedule-k1", () => {
  it.each(["gareth", "elaida", "lan", "min", "mat"])(
    "records the K-1 fact of scenario %s",
    async (name) => {
      const { k1, entityId, holdingKey } = await scenarioK1(name);
      const result = await ingest(inputFor(entityId, k1.value));
      expect(result).toMatchObject({ factKey: k1.key, entityId, holdingKey, notHandled: [] });
      expect(written()).toEqual([{ key: k1.key, value: k1.value, category: "k1" }]);
    },
  );

  it("records a partnership K-1 fact", async () => {
    const key = makePartnershipK1FactKey("cairhien-builders");
    await ingest(inputFor("cairhien-builders", partnershipK1));
    expect(written()).toEqual([{ key, value: partnershipK1, category: "k1" }]);
    expect(readK1Facts(store.facts).malformedKeys).toEqual([]);
  });

  it("records what a fund's statements and Schedule K-3 say", async () => {
    await ingest(inputFor("amador", fundK1));
    const key = makePartnershipK1FactKey("amador");
    expect(written()).toEqual([{ key, value: fundK1, category: "k1" }]);
    expect(readK1Facts(store.facts).malformedKeys).toEqual([]);
  });

  it("refuses a call that fills another form's part, and records nothing", async () => {
    const input = { ...inputFor("cairhien-builders", partnershipK1), trust: { isEstate: false } };
    await expect(ingest(input)).rejects.toThrow(/Nothing was recorded/);
    expect(written()).toEqual([]);
  });

  it("spells a box and a code the way the box tables do", () => {
    /* A K-1 marks a code that has a statement with an asterisk. */
    expect(boxCodeOf("B*")).toBe("B");
    expect(boxCodeOf("*")).toBeUndefined();
    expect(boxLabelOf("14*")).toBe("14");
    expect(boxLabelOf(" Box 4A ")).toBe("4a");
    expect(boxLabelOf("17")).toBe("17");
    expect(boxCodeOf(" zz")).toBe("ZZ");
    expect(boxCodeOf(" ")).toBeUndefined();
  });

  it("returns what the K-1 still needs, and where each answer goes", async () => {
    const { openQuestions } = await ingest(inputFor("cairhien-builders", partnershipK1));
    const questions = openQuestions as Array<{ question: string; record: string }>;
    expect(questions.map(({ record }) => record)).toEqual([
      "record-k1-holding: owner; when Part II names an IRA or another retirement account, notOnReturn alone, once the user has confirmed it",
      "record-k1-holding: materiallyParticipated",
      "record-k1-holding: carriedLosses; an empty object when there is none",
    ]);
    expect(questions[1].question).toMatch(/more than 500 hours.*limited partner/);
  });

  it("adds the lines of Schedule K-3 that a field takes together", async () => {
    const k3 = { ...fundK1.scheduleK3!, relatedDeductions: [100, 20.5], interestExpense: [] };
    await ingest(inputFor("amador", { ...fundK1, scheduleK3: k3 as never }));
    expect(valueOf(makePartnershipK1FactKey("amador"))).toMatchObject({
      scheduleK3: { relatedDeductions: 120.5, interestExpense: 0, totalGrossIncome: 9000 },
    });
  });

  it("keeps a failure to read the questions apart from the recording", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    store.broken = true;
    const result = await ingest(inputFor("cairhien-builders", partnershipK1));
    expect(result).toMatchObject({
      openQuestions: [],
      questionsUnread: expect.stringMatching(/^Recorded\./),
    });
    expect(written()).toHaveLength(1);
  });
});

describe("ingest-schedule-k1 with onlyChanges", () => {
  const key = makePartnershipK1FactKey("amador");
  const again = { year: 2025, form: "1065", entityId: "amador", onlyChanges: true };
  const names = { entityName: fundK1.entityName, entityEin: fundK1.entityEin };

  it("replaces the entries of a box and code in their place, and keeps the rest", async () => {
    const stmt = {
      ...fundK1,
      boxes: [
        { box: "5", amount: 60 },
        { box: "11", code: "ZZ" },
        { box: "20", code: "Z" },
      ],
    };
    await ingest(inputFor("amador", stmt));
    const lines = [
      { box: "11", code: "ZZ", amount: 900, kind: "trading" },
      { box: "11", code: "ZZ", amount: -300, kind: "short_term_gain" },
    ];
    await ingest({ ...again, ...names, boxes: lines });
    expect(valueOf(key)).toEqual({
      ...fundK1,
      boxes: [{ box: "5", amount: 60 }, ...lines, { box: "20", code: "Z" }],
    });
  });

  it("adds a box that was not there, and changes one item of Part II", async () => {
    await ingest(inputFor("amador", fundK1));
    const partnership = { liabilitiesAtStart: { recourse: 10 } };
    await ingest({ ...again, ...names, boxes: [{ box: "5", amount: 60 }], partnership });
    expect(valueOf(key)).toEqual({
      ...fundK1,
      liabilitiesAtStart: { recourse: 10 },
      boxes: [...fundK1.boxes, { box: "5", amount: 60 }],
    });
  });

  it("refuses a K-1 that is not recorded, or is recorded for another form", async () => {
    await expect(ingest({ ...again, ...names, boxes: [] })).rejects.toThrow(/Nothing was recorded/);
    await ingest(inputFor("amador", fundK1));
    const asTrust = { ...again, ...names, form: "1041", boxes: [] };
    await expect(ingest(asTrust)).rejects.toThrow(/no Form 1041 K-1/);
    expect(written()).toHaveLength(1);
  });
});

describe("California's answer about tax-exempt interest", () => {
  const ANSWER = caScheduleCaAdditionKey("2b");
  const answered = () =>
    store.facts.unshift({ key: ANSWER, category: "state_local_tax", value: 500 } as never);
  const k1 = { year: 2025, form: "1065", entityName: "Amador LP", entityEin: "00-0001066" };
  const exempt = (amount: number) => ({ ...k1, boxes: [{ box: "18", code: "A", amount }] });

  it("is asked again when a K-1 brings such interest or changes it, and not for another K-1", async () => {
    answered();
    const other = await ingest({ ...k1, boxes: [{ box: "5", amount: 90 }] });
    expect(other.askAgain).toBeUndefined();
    expect(valueOf(ANSWER)).toBe(500);
    expect(await ingest({ ...exempt(300), onlyChanges: true })).toMatchObject({
      askAgain: [ANSWER],
    });
    expect(valueOf(ANSWER)).toBeNull();

    answered();
    const same = await ingest({ ...exempt(300), onlyChanges: true });
    expect(same.askAgain).toBeUndefined();
    const corrects = makePartnershipK1FactKey("amador-lp");
    expect(await ingest({ ...exempt(400), corrects })).toMatchObject({ askAgain: [ANSWER] });
    expect(valueOf(ANSWER)).toBeNull();
  });
});
