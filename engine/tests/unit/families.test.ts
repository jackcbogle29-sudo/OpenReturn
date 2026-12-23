/*
 * What every test family must hold (scenarios/families/README.md). A family is
 * found by its folder, so a new one is checked with no change here.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { evaluateScenario, pendingInputs, yearOverYear } from "../../src/index.js";
import { catalog, FORMS } from "../../src/registry.js";
import { lastYearProblems } from "../scenarios/families/checkLastYear.js";
import { documentProblems, recipeProblems } from "../scenarios/families/checkRecipe.js";
import type { FamilyScenario } from "../scenarios/families/family.js";
import { familyDocuments, type FamilyDocument } from "../scenarios/families/familyDocuments.js";
import { return2024Input } from "../scenarios/families/lastYearFacts.js";
import { drawFamilyDocument, readmeOf } from "../scenarios/families/render.js";
import { return2024Pdf } from "../scenarios/families/return2024.js";
import {
  FAMILIES_FOLDER,
  familyScenarioNames,
  loadScenario,
  scenarioFolder,
  scenarioNames,
} from "../scenarios/index.js";

const FOLDER = join(__dirname, "../scenarios", FAMILIES_FOLDER);
const names = familyScenarioNames();
const families = (await Promise.all(names.map(loadScenario))) as FamilyScenario[];

const evaluate = ({ name, taxYear, decisions }: FamilyScenario, facts: FamilyScenario["facts"]) =>
  evaluateScenario({ filing: { id: name, taxYear }, facts, decisions });
const both = ({ family }: FamilyScenario): FamilyDocument[] =>
  (["lastYear", "thisYear"] as const).flatMap((year) => familyDocuments(family, year));

describe("the set of families", () => {
  it("is in the golden suite, each in its own folder", () => {
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) {
      expect(scenarioNames()).toContain(name);
      expect(scenarioFolder(name)).toBe(`families/${name}`);
    }
  });

  it("gives each family its own number, so no two share an ID", () => {
    const numbers = families.map(({ family }) => family.number);
    expect(new Set(numbers).size).toBe(numbers.length);
  });
});

describe.each(families.map((scenario) => [scenario.name, scenario] as const))(
  "%s",
  (name, scenario) => {
    const { family, expected } = scenario;

    it("is marked independent", () => {
      expect(scenario.verification).toBe("independent");
      expect(family.name).toBe(name);
    });

    it("keeps the rules of a recipe", () => {
      expect(recipeProblems(scenario)).toEqual([]);
    });

    it("has a 2024 return that adds up and equals its 2024 documents", () => {
      expect(lastYearProblems(family)).toEqual([]);
    });

    const packet = return2024Input(family);
    it.skipIf(!packet)("has a 2024 return that fills the official blanks", async () => {
      const { drawn } = await return2024Pdf(packet!);
      expect(drawn.length).toBeGreaterThan(0);
    });

    it("draws every value of every document, and nothing else", async () => {
      const problems = await Promise.all(
        both(scenario).map(async (document) =>
          documentProblems(document, (await drawFamilyDocument(document)).drawn),
        ),
      );
      expect(problems.flat()).toEqual([]);
    });

    it("has the documents and the README that the recipe gives (run render.ts)", async () => {
      const documents = familyDocuments(family, "thisYear");
      const docs = join(FOLDER, name, "docs");
      const committed = (readdirSync(docs, { recursive: true }) as string[])
        .filter((file) => file.endsWith(".pdf"))
        .sort();
      expect(committed).toEqual(documents.map(({ file }) => file).sort());
      for (const document of documents) {
        const { pdf } = await drawFamilyDocument(document);
        const isSame = Buffer.from(pdf).equals(readFileSync(join(docs, document.file)));
        expect(isSame, document.file).toBe(true);
      }
      const readme = join(FOLDER, name, "README.md");
      expect(existsSync(readme) && readFileSync(readme, "utf8")).toBe(readmeOf(scenario));
    });

    it("files exactly the declared forms", () => {
      const { forms } = evaluate(scenario, scenario.facts);
      const filed = [...forms.values()].filter(({ mustFile }) => mustFile.ok && mustFile.value);
      expect(filed.map(({ formId }) => formId).sort()).toEqual([...expected.files].sort());
    });

    it.each([
      ["with every document", scenario.facts],
      ["before the late documents", scenario.early],
    ])("has nothing pending %s", (_when, facts) => {
      const { pendingFacts, ...pending } = pendingInputs(evaluate(scenario, facts));
      expect(pending).toEqual({ pendingDecisions: [], pendingAssumptions: [] });
      /* A joint amount waits for this filer's share, which the check asks for. */
      const askedLater = family.answersWhenAsked?.map(([, key]) => key) ?? [];
      const known = facts === scenario.early ? askedLater : [];
      expect(pendingFacts.filter((key) => !known.includes(key))).toEqual([]);
    });

    it("expects lines of the declared forms, each confirmed outside the engine", () => {
      const { files, lines, notConfirmed = [] } = expected;
      const known = new Set(FORMS.map(({ formId }) => formId));
      expect(files.filter((formId) => !known.has(formId))).toEqual([]);
      const ids = [...Object.keys(lines), ...notConfirmed];
      expect(ids.filter((id) => catalog.getField(id) === undefined)).toEqual([]);
      const isDeclared = (id: string) => files.some((formId) => id.startsWith(`${formId}.`));
      expect(ids.filter((id) => !isDeclared(id))).toEqual([]);
      expect(notConfirmed.filter((id) => id in lines)).toEqual([]);
      const bare = Object.entries(lines).filter(([, [, ...sources]]) => sources.length === 0);
      expect(bare.map(([id]) => id)).toEqual([]);
    });
  },
);

describe("the year-over-year check", () => {
  it.each(families.map((scenario) => [scenario.name, scenario] as const))(
    "asks what a careful preparer asks: %s",
    (_name, scenario) => {
      const { mustAsk, mustNotAsk, explained = [] } = scenario.lastYearCheck;
      const check = (facts: FamilyScenario["facts"]) => {
        const { questions, notes } = yearOverYear(evaluate(scenario, facts));
        return {
          asked: questions.flatMap(({ ids }) => ids).sort(),
          notes: notes.map(({ id }) => id),
        };
      };
      const early = check(scenario.early);
      expect(early.asked.filter((id) => mustNotAsk.some((change) => change.id === id))).toEqual([]);
      expect(early.asked).toEqual(mustAsk.map(({ id }) => id).sort());
      expect(explained.filter(({ id }) => !early.notes.includes(id))).toEqual([]);
      /* A late document or a new fact settles its question and raises no other. */
      const open = mustAsk.filter(({ answer }) =>
        ["expected_change", "not_sure"].includes(answer.outcome),
      );
      expect(check(scenario.facts).asked).toEqual(open.map(({ id }) => id).sort());
    },
  );
});
