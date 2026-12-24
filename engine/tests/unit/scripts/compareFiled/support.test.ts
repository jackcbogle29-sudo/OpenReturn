import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  checkSupport,
  maskKey,
  SIMPLE_FACT_KEYS,
} from "../../../../scripts/compareFiled/support.js";
import {
  AMT_KEYS,
  BOND_PREMIUM_ELECTION_KEY,
  caScheduleCaAdditionKey,
  correctBasisKeyOf,
  isTradeFact,
  makeEducationCreditStudentFactKey,
  makeForm1098TFactKey,
  makeOidFactKey,
  makeTaxableOidKey,
  makeTradeFactKey,
  OID_AS_PRINTED_KEY,
} from "../../../../src/facts/index.js";
import { jordanScenario } from "../../../scenarios/jordan/index.js";
import { leilwinScenario } from "../../../scenarios/synthetic/leilwin/index.js";
import type { Scenario } from "../../../types.js";

/* The shared inputs, the base slots and every form's own resolveInfo.ts (Schedule A, FTB 3526, …). */
const RESOLVERS = [
  "src/baseFilingInfo.ts",
  "src/resolverInputs.ts",
  ...globSync("src/**/resolveInfo.ts"),
];

const MODELED = new Set(jordanScenario.forms.map((form) => form.formId));

describe("checkSupport", () => {
  it("passes jordan", () => {
    expect(checkSupport(jordanScenario, MODELED)).toEqual([]);
  });

  it("flags unknown facts with a masked key, and out-of-scope answers", () => {
    const scenario: Scenario = {
      ...jordanScenario,
      facts: [
        ...jordanScenario.facts,
        { ...jordanScenario.facts[0], key: "account.some-partnership.k1" },
      ],
      decisions: jordanScenario.decisions.map((decision) =>
        decision.decisionKey === "decisions.scope.ca_residency"
          ? { ...decision, decision: "part_year" }
          : decision,
      ),
    };
    const issues = checkSupport(scenario, MODELED).map((i) => `${i.kind} ${i.subject}`);
    expect(issues).toEqual([
      "unknown_fact account.<name>.k1",
      "out_of_scope decisions.scope.ca_residency",
    ]);
  });

  it("accepts Form 1098-T and Form 8863 student facts without flagging unknown_fact", () => {
    const scenario: Scenario = {
      ...jordanScenario,
      facts: [
        ...jordanScenario.facts,
        {
          ...jordanScenario.facts[0],
          category: "education",
          key: makeForm1098TFactKey("state-university", "alex"),
          value: { institutionName: "State University", box1: 4500 },
        },
        {
          ...jordanScenario.facts[0],
          category: "education",
          key: makeEducationCreditStudentFactKey("alex"),
          value: { credit: "aotc", studentName: "Alex Example", form1098TKeys: [] },
        },
      ],
    };
    expect(checkSupport(scenario, MODELED)).toEqual([]);
  });

  it("accepts a Form 1099-OID and the answers it needs", () => {
    const form = makeOidFactKey("big-broker", "99900ta12");
    const keys = [
      form,
      makeTaxableOidKey(form),
      OID_AS_PRINTED_KEY,
      BOND_PREMIUM_ELECTION_KEY,
      caScheduleCaAdditionKey("2b"),
      AMT_KEYS.privateActivityBondOid,
    ];
    const facts = keys.map((key) => ({ ...jordanScenario.facts[0], key }));
    const scenario = { ...jordanScenario, facts: [...jordanScenario.facts, ...facts] };
    expect(checkSupport(scenario, MODELED)).toEqual([]);
  });

  it("accepts Forms 3922, their answers and a stated correct basis", () => {
    const facts = leilwinScenario.facts.filter((fact) => /espp|other_shares/.test(fact.key));
    const correctBasis = {
      ...jordanScenario.facts[0],
      category: "capital_gains",
      key: correctBasisKeyOf(makeTradeFactKey("big-broker", "s-1")),
      value: 980,
    };
    const scenario = {
      ...jordanScenario,
      facts: [...jordanScenario.facts, ...facts, correctBasis],
    };
    expect(facts.length).toBe(8);
    expect(checkSupport(scenario, MODELED)).toEqual([]);
  });

  it("masks names in keys", () => {
    expect(maskKey("account.big-broker.trades.bb-d-01")).toBe("account.<name>.trades.<id>");
    expect(maskKey("account.big-broker.oid.99900ta12.taxable_oid")).toBe(
      "account.<name>.oid.<id>.taxable_oid",
    );
    expect(maskKey("decisions.trade.bb-d-01.form_8949_box")).toBe(
      "decisions.trade.<id>.form_8949_box",
    );
    expect(maskKey("amt.iso_exercise_terms.employer.big-corp.iso_exercise.2025-06-16")).toBe(
      "amt.iso_exercise_terms.employer.<name>.iso_exercise.2025-06-16",
    );
    expect(maskKey("espp.income_in_w2.big-corp")).toBe("espp.income_in_w2.<name>");
    expect(maskKey("capital_gains.other_shares_within_30_days.account.big.trades.bb-1")).toBe(
      "capital_gains.other_shares_within_30_days.account.<name>.trades.<id>",
    );
  });

  it("masks and accepts a sale whose account and quantity have a dot", () => {
    const trade = jordanScenario.facts.find(isTradeFact)!;
    const key = "account.j.p.broker.trades.bb-d-q10.5";
    const boxKey = "decisions.trade.bb-d-q10.5.form_8949_box";
    expect(maskKey(key)).toBe("account.<name>.trades.<id>");
    expect(maskKey(`${key}.reported_basis`)).toBe("account.<name>.trades.<id>.reported_basis");
    expect(maskKey(boxKey)).toBe("decisions.trade.<id>.form_8949_box");
    const scenario: Scenario = {
      ...jordanScenario,
      facts: [...jordanScenario.facts, { ...trade, key }],
      decisions: [
        ...jordanScenario.decisions,
        { ...jordanScenario.decisions[0], decisionKey: boxKey, decision: "partI.boxA" },
      ],
    };
    expect(checkSupport(scenario, MODELED)).toEqual([]);
  });
});

describe("SIMPLE_FACT_KEYS", () => {
  it("lists every single-value fact key the resolvers read", () => {
    const read = RESOLVERS.flatMap((path) =>
      [...readFileSync(path, "utf8").matchAll(/\b(?:num|text)\(inputs, "([a-z0-9_.]+)"/g)].map(
        (match) => match[1],
      ),
    ).filter((key) => !key.startsWith("identity."));
    expect(read.length).toBeGreaterThan(5);
    expect(read.filter((key) => !SIMPLE_FACT_KEYS.has(key))).toEqual([]);
  });
});
