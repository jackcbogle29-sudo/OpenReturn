import {
  CA_RESIDENCY,
  CA_RESIDENCY_DECISION_KEY,
  CA_SOURCE_INCOME_DECISION_KEY,
} from "@openreturn/engine/facts";
import { expect, it } from "vitest";
import { cadeInstructions } from "../../../src/agents/cade.instructions";
import { topicSkills } from "../../../src/skills";

const texas = topicSkills.find(({ skill }) => skill.name === "texas-resident");

it("routes by confirmed residency before the first California identity field", () => {
  const route = cadeInstructions.indexOf("`texas-resident`");
  expect(route).toBeGreaterThanOrEqual(0);
  expect(route).toBeLessThan(cadeInstructions.indexOf("`identity.address.county`"));
});

it("names the engine's California residency values", () => {
  expect(cadeInstructions).toContain(CA_RESIDENCY_DECISION_KEY);
  expect(cadeInstructions).toContain(`"${CA_RESIDENCY.fullYear}"`);
  expect(cadeInstructions).toContain(`"${CA_RESIDENCY.nonresident}"`);
});

it("the registered skill names the source question and the two separate filing decisions", () => {
  expect(texas?.skill.instructions ?? "").toContain(CA_SOURCE_INCOME_DECISION_KEY);
  expect(texas?.tools).toEqual({});
  expect(texas?.skill.description).toContain(CA_RESIDENCY.nonresident);
  expect(texas?.skill.description).toContain(CA_SOURCE_INCOME_DECISION_KEY);
  expect(texas?.skill.instructions).toContain("decisions.scope.must_file_ca_540");
  expect(texas?.skill.instructions).toContain("decisions.scope.must_file_540nr");
});
