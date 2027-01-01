import {
  CA_RESIDENCY,
  CA_RESIDENCY_DECISION_KEY,
  CA_SOURCE_INCOME_DECISION_KEY,
} from "@openreturn/engine/facts";
import { expect, it } from "vitest";
import { cadeInstructions } from "../../../src/agents/cade.instructions";
import { topicSkills } from "../../../src/skills";

const texas = topicSkills.find(({ skill }) => skill.name === "texas-resident");
const california = topicSkills.find(({ skill }) => skill.name === "california-resident");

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

it("loads California rules for new and recorded full-year answers before state intake", () => {
  const route = cadeInstructions.split("`identity.address.county`")[0];
  expect(route).toMatch(/California all year.*record.*"full_year"/);
  expect(route).toMatch(/"full_year".*on record.*load `california-resident`.*before.*default/i);
  expect(california?.skill.description).toContain(CA_RESIDENCY_DECISION_KEY);
  expect(california?.skill.description).toContain(CA_RESIDENCY.fullYear);
});

it("keeps California scoping in the registered skill", () => {
  expect(california?.tools).toEqual({});
  const rules = california?.skill.instructions ?? "";
  expect(rules).toContain("identity.address.county");
  expect(rules).toContain("use_tax.owed_amount");
  expect(rules).toContain("decisions.scope.use_tax_zero_reason");
  expect(rules).toContain("decisions.scope.mailing_same_as_principal_residence");
  expect(rules).toContain("health_coverage.full_year_mec");
  expect(cadeInstructions).not.toContain("## California scoping");
});

it("loads the California skill on a correction from Texas", () => {
  expect(texas?.skill.instructions).toMatch(/"full_year".*load `california-resident`.*Form 540/);
});

it("the registered skill names the source question and the two separate filing decisions", () => {
  expect(texas?.skill.instructions ?? "").toContain(CA_SOURCE_INCOME_DECISION_KEY);
  expect(texas?.tools).toEqual({});
  expect(texas?.skill.description).toContain(CA_RESIDENCY.nonresident);
  expect(texas?.skill.description).toContain(CA_SOURCE_INCOME_DECISION_KEY);
  expect(texas?.skill.instructions).toContain("decisions.scope.must_file_ca_540");
  expect(texas?.skill.instructions).toContain("decisions.scope.must_file_540nr");
});

const instructions = texas?.skill.instructions ?? "";

it("records uncertainty for review before closing an old resident filing decision", () => {
  expect(instructions).toMatch(/not sure.*`true` for review/i);
  expect(instructions).toMatch(/after recording.*source.*Form 540.*`false`/i);
});

it("checks for community income before recording residency on a nonjoint return", () => {
  const first = instructions.split(CA_RESIDENCY_DECISION_KEY)[0];
  expect(first).toMatch(/married filing separately/i);
  expect(first).toMatch(/head of household.*single/i);
  expect(first).toMatch(/married at any time in 2025/i);
  expect(first).toMatch(/marriage ended/i);
  expect(first).toMatch(/stop.*CPA review/i);
});

it("keeps the federal blindness question for each filer even when it isn't pending", () => {
  expect(instructions).toContain("identity.blind");
  expect(instructions).toContain("identity.spouse.blind");
  expect(instructions).toMatch(/ask.*pending.*federal standard deduction/i);
});

it("includes California K-1 income in both the one question and the review triggers", () => {
  const [question, records] = instructions.split(CA_SOURCE_INCOME_DECISION_KEY);
  expect(question?.match(/\?/g)).toHaveLength(1);
  expect(question).toMatch(/K-1.*partnership.*S corporation.*trust/);
  expect(records).toMatch(/California.source.*K-1/);
});

it("distinguishes the California payment year and personal investments from business income", () => {
  expect(instructions).toMatch(/payment for 2025/);
  expect(instructions).toMatch(/2024.*paid in 2025/);
  expect(instructions).toMatch(/interest.*dividends.*stock sales.*California business.*trading/);
  expect(instructions).toMatch(/work.*shares.*vested.*property you sold there/);
});
