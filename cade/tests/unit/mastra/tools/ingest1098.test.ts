import { describe, expect, it } from "vitest";
import { cadeInstructions } from "../../../../src/mastra/agents/cade.instructions.js";
import { form1098Skill } from "../../../../src/mastra/skills/form1098.js";
import { form1098Line8a } from "../../../../src/mastra/tools/ingest/ingest1098.js";

describe("form1098Line8a", () => {
  it("records the interest alone when the 1098 reports no points", () => {
    expect(form1098Line8a(8059)).toBe(8059);
  });

  it("adds the points reported in box 6 to the interest", () => {
    expect(form1098Line8a(8059, 1200)).toBe(9259);
  });
});

it("Cade's scope accepts two Form 1098 statements", () => {
  expect(cadeInstructions).toContain("mortgage interest on up to two Forms 1098");
});

it("points a later correction at the recorded Form 1098 and keeps answers for blank boxes", () => {
  expect(form1098Skill.skill.instructions).toContain("corrects");
  expect(form1098Skill.skill.instructions).toContain("mortgage.origination_date_form_1098");
  expect(form1098Skill.skill.instructions).toContain("mortgage.outstanding_principal_form_1098");
});
