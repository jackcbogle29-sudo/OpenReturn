/* What a family's return must give is found wrong when expected.ts, lastYear.ts or an answer is. */

import { describe, expect, it } from "vitest";
import { makeW2FactKey } from "../../src/facts/index.js";
import { changed, type Parts } from "../helpers/changedFamily.js";
import { recipeProblems } from "../scenarios/families/checkRecipe.js";
import {
  askedProblems,
  evaluateBoth,
  expectedProblems,
  filedProblems,
  misreadProblems,
  pendingProblems,
  unaskedProblems,
} from "../scenarios/families/checkResult.js";
import type { FamilyScenario } from "../scenarios/families/family.js";
import { familyDocuments } from "../scenarios/families/familyDocuments.js";
import { tillbrook } from "../scenarios/families/tillbrook/index.js";

const { expected } = tillbrook;

describe("the rules of a result find", () => {
  const results = evaluateBoth(tillbrook);
  const line = Object.keys(expected.lines)[0]!;

  it.each<[string, (parts: Parts) => void, RegExp]>([
    [
      "a form left out",
      ({ expected: it }) => it.files.shift(),
      /the return files .*, which expected.files leaves out/,
    ],
    [
      "a form that does not file",
      ({ expected: it }) => it.files.push("form-6781"),
      /has form-6781, which the return does not file/,
    ],
    [
      "a form that is none",
      ({ expected: it }) => it.files.push("form-990"),
      /form-990, which is no form/,
    ],
    ["a form twice", ({ expected: it }) => it.files.push(it.files[0]!), /twice/],
    [
      "a line that is none",
      ({ expected: it }) => (it.lines["form-1040.line.99"] = [5, "taxcalc"]),
      /is no line of the engine/,
    ],
    [
      "a return with nothing said of its tax",
      ({ expected: it }) => (it.lines = {}),
      /has no form-1040.line.24: a checker/,
    ],
    ["a line with no source", ({ expected: it }) => (it.lines[line] = [5]), /has no source/],
    [
      "a source that is none",
      ({ expected: it }) => (it.lines[line] = [5, "turbotax" as "taxcalc"]),
      /a source that is none of/,
    ],
    [
      "a source with no text",
      ({ expected: it }) => (it.lines[line] = [5, { cite: "", work: "" }]),
      /a source that is none of/,
    ],
    [
      "an engine error with no right amount",
      ({ expected: it }) => (it.engineErrors = { "form-1040.line.99": "-" }),
      /lines has no right amount/,
    ],
    [
      "a question that the check does not ask",
      ({ lastYearCheck: it }) =>
        it.mustAsk.push({
          id: "line.wages",
          why: "-",
          answer: { says: "-", outcome: "expected_change" },
        }),
      /the check does not ask/,
    ],
    [
      "a note that the check does not give",
      ({ lastYearCheck: it }) => (it.explained = [{ id: "note.status", because: "-" }]),
      /does not note/,
    ],
  ])("%s", (_what, change, problem) => {
    const scenario = changed(change);
    const problems = [
      ...filedProblems(scenario, results),
      ...expectedProblems(scenario),
      ...askedProblems(scenario, results),
    ];
    expect(problems.join("\n")).toMatch(problem);
  });

  it("lines that are blank behind a gap of the engine, once for each gap", () => {
    const { all } = results;
    const form = all.forms.get("form-1040")!;
    const behindGap = { fieldId: "form-540nr.1.line.32", reason: "Not asked for." };
    const fields = form.fields.map((field, index) =>
      index < 2 ? { ...field, result: { ok: false as const, reason: "-", behindGap } } : field,
    );
    const forms = new Map(all.forms).set("form-1040", { ...form, fields });
    const [first, second] = fields.map(({ fieldId }) => fieldId);
    expect(filedProblems(tillbrook, { all: { ...all, forms } })).toEqual([
      `blank for want of form-540nr.1.line.32: ${first}, ${second}. Not asked for. Give what it needs, or list the lines in notConfirmed`,
    ]);
  });

  it("a blank total, which no list excuses", () => {
    const { all } = results;
    const form = all.forms.get("form-1040")!;
    const total = "form-1040.line.24";
    const behindGap = { fieldId: "form-8962.0.line.3", reason: "Not asked for." };
    const fields = form.fields.map((field) =>
      field.fieldId === total
        ? { ...field, result: { ok: false as const, reason: "-", behindGap } }
        : field,
    );
    const forms = new Map(all.forms).set("form-1040", { ...form, fields });
    const scenario = changed(({ expected: it }) => {
      delete it.lines[total];
      it.notConfirmed = [total];
    });
    expect(filedProblems(scenario, { all: { ...all, forms } }).join()).toMatch(
      /The return has no form-1040.line.24: the engine cannot do this yet/,
    );
  });

  it("an answer with a value that its line cannot use", () => {
    const scenario = changed(({ family: it }) => {
      it.filingStatus = "head_of_household";
      it.dependents = [
        { first: "Ana", last: "Tillbrook", relationship: "Daughter", dob: "03/02/2017" },
      ];
      const status = "filing_status.ca_hoh_marital_status";
      it.answers.push(["filing_status", status, "never_married"]);
    });
    const problems = pendingProblems(scenario, evaluateBoth(scenario)).join("\n");
    expect(problems).toMatch(
      /ca_hoh_marital_status, which form-3532 reads, is in answers with a value that it cannot use, .*\(src\/facts\/kinds\/headOfHousehold.ts\)/,
    );
    expect(problems).toMatch(
      /dependent.ana-tillbrook, .* has no answer for it: add it to `answers` of the person/,
    );
  });

  it("an answer of a wrong shape, by its key", () => {
    const scenario = changed(({ family: it }) => {
      it.answers.push(["estimated_payments", "estimated_tax.payment.q1", { amount: 500 }]);
    });
    expect(() => evaluateBoth(scenario)).toThrow(/stops at the value of estimated_tax.payment.q1/);
  });

  it("an answer that is missing, which keeps the check from asking", () => {
    const scenario = changed(({ family, lastYearCheck: it }) => {
      family.answers = family.answers.filter(([, key]) => key !== "use_tax.owed_amount");
      it.mustAsk.push({ id: "line.wages", why: "-", answer: { says: "-", outcome: "not_sure" } });
    });
    const without = evaluateBoth(scenario);
    expect(pendingProblems(scenario, without)).toEqual([
      "the fact use_tax.owed_amount, which form-540 reads, is missing: add it to answers",
      "the decision decisions.scope.use_tax_zero_reason is missing: add it to decisions",
    ]);
    expect(askedProblems(scenario, without)).toEqual([
      "the check asks nothing while a fact or a decision is missing",
    ]);
  });

  it("an answer for later that nobody asks for and no line reads", () => {
    const told = changed(({ family: it }) => {
      it.answersWhenAsked = [
        ["other", "prior_year.federal_tax", 5652],
        /* The first answer was 0: this one moves the use tax. */
        ["use_tax", "use_tax.owed_amount", 5],
        /* Form 540 waits for it. */
        it.answers.find(([, key]) => key === "health_coverage.full_year_mec")!,
      ];
      it.answers = it.answers.filter(([, key]) => key !== "health_coverage.full_year_mec");
    });
    expect(unaskedProblems(told, evaluateBoth(told))).toEqual([
      "prior_year.federal_tax is in answersWhenAsked, and without it nothing is asked and no line changes: leave it out",
    ]);
  });

  it("a question that lastYear.ts does not list", () => {
    const scenario = changed(({ family: { lastYear } }) => {
      lastYear.form1040.line3b = 4000;
      for (const line of ["line9", "line11", "line15"] as const) lastYear.form1040[line]! += 4000;
    });
    expect(askedProblems(scenario, evaluateBoth(scenario))).toEqual([
      "the check asks line.dividends, which lastYear.ts does not list",
      "with every document and answer the check still asks line.dividends: nothing settled it",
    ]);
  });
});

/* The page says 3,323.04 of tax withheld. */
describe("a misread box", () => {
  const read = (box2: number, unnoticed?: string) =>
    changed(({ family, lastYearCheck: it }) => {
      const w2 = family.sources.find(({ id }) => id === "delverton")!;
      Object.assign(w2.options, { misread: { box2 }, ...(unnoticed && { unnoticed }) });
      if (unnoticed) return;
      it.mustNotAsk = it.mustNotAsk.filter(({ id }) => id !== "line.withholding");
      const answer = { says: "Box 2 is $3,323.04.", outcome: "new_fact" } as const;
      it.mustAsk.push({ id: "line.withholding", why: "It is tax already paid.", answer });
    });
  const problems = (scenario: FamilyScenario) => [
    ...recipeProblems(scenario),
    ...misreadProblems(scenario, evaluateBoth(scenario)),
    ...askedProblems(scenario, evaluateBoth(scenario)),
  ];

  it("is in the facts until the check asks, and never on the page or in the return", () => {
    const scenario = read(323.04);
    const key = makeW2FactKey("delverton-foods-inc");
    const box2 = (facts: FamilyScenario["facts"]) =>
      facts.filter((fact) => fact.key === key).map(({ value }) => (value as { box2: number }).box2);
    expect(box2(scenario.early)).toEqual([323.04]);
    expect(box2(scenario.facts)).toEqual([3323.04]);
    const [, page] = familyDocuments(scenario.family, "thisYear");
    expect(page!.value).toMatchObject({ box2: 3323.04 });
    expect(scenario.early.length).toBe(tillbrook.early.length);
    expect(problems(scenario)).toEqual([]);
  });

  it("that the check does not notice must say why", () => {
    const [problem, ...others] = misreadProblems(read(3223.04), evaluateBoth(read(3223.04)));
    expect(problem).toMatch(/asks nothing about the misread delverton-w-2: .* unnoticed/);
    expect(others).toEqual([]);
    expect(problems(read(3223.04, "$100 of $6,018 is too little to see."))).toEqual([]);
  });

  it.each<[string, FamilyScenario, RegExp]>([
    ["that is noticed after all", read(323.04, "-"), /the check notices the misread delverton-w-2/],
    ["that is what the page says", read(3323.04), /misread of delverton-w-2 changes no fact/],
  ])("%s", (_what, scenario, problem) => {
    expect(misreadProblems(scenario, evaluateBoth(scenario)).join()).toMatch(problem);
  });
});
