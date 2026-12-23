/*
 * What every test family must hold (scenarios/families/README.md). A family is
 * found by its folder, so a new one is checked with no change here.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lastYearProblems } from "../scenarios/families/checkLastYear.js";
import { documentProblems, recipeProblems } from "../scenarios/families/checkRecipe.js";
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
    const { family } = scenario;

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

    /* Made in the first test that needs it: most runs filter to one family. */
    let evaluated: ReturnType<typeof evaluateBoth> | undefined;
    const results = () => (evaluated ??= evaluateBoth(scenario));

    it("files exactly the declared forms, with no line blank for want of support", () => {
      expect(filedProblems(scenario, results())).toEqual([]);
    });

    it("has nothing pending, with every document and before the late ones", () => {
      expect(pendingProblems(scenario, results())).toEqual([]);
    });

    it("is told nothing later that nobody asks for", () => {
      expect(unaskedProblems(scenario, results())).toEqual([]);
    });

    it("notices a misread document, or says that it does not", () => {
      expect(misreadProblems(scenario, results())).toEqual([]);
    });

    it("expects lines of the declared forms, each confirmed outside the engine", () => {
      expect(expectedProblems(scenario)).toEqual([]);
    });

    it("is asked what a careful preparer asks about last year", () => {
      expect(askedProblems(scenario, results())).toEqual([]);
    });
  },
);
