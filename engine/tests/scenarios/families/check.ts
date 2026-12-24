/*
 * The rules of families.test.ts for the families named on the command line, in a
 * quarter of the time: an author runs it after each change.
 *
 *   npx tsx tests/scenarios/families/check.ts <name>...
 */

import { loadScenario } from "../index.js";
import { lastYearProblems } from "./checkLastYear.js";
import { recipeProblems } from "./checkRecipe.js";
import {
  askedProblems,
  evaluateBoth,
  expectedProblems,
  filedProblems,
  misreadProblems,
  pendingProblems,
  unaskedProblems,
  UnreadableAnswer,
} from "./checkResult.js";
import type { FamilyScenario } from "./family.js";

async function problemsOf(name: string): Promise<string[]> {
  const scenario = (await loadScenario(name)) as FamilyScenario;
  const problems = [...recipeProblems(scenario), ...lastYearProblems(scenario.family)];
  let results: ReturnType<typeof evaluateBoth>;
  try {
    results = evaluateBoth(scenario);
  } catch (error) {
    if (error instanceof UnreadableAnswer) return [...problems, error.message];
    throw error;
  }
  return [
    ...problems,
    ...pendingProblems(scenario, results),
    ...unaskedProblems(scenario, results),
    ...misreadProblems(scenario, results),
    ...expectedProblems(scenario),
    ...filedProblems(scenario, results),
    ...askedProblems(scenario, results),
  ];
}

async function main() {
  for (const name of process.argv.slice(2)) {
    const problems = await problemsOf(name);
    console.log(`${name}: ${problems.length === 0 ? "keeps the rules" : ""}`);
    for (const problem of problems) console.log(`- ${problem}`);
    if (problems.length > 0) process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
