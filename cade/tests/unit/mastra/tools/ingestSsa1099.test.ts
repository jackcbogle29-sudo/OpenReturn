import { makeSocialSecurityFactKey } from "@openreturn/engine/facts";
import { describe, expect, it } from "vitest";
import { ssa1099Skill } from "../../../../src/mastra/skills/ssa1099.js";
import { ssaSlug } from "../../../../src/mastra/tools/ingest/ingestSsa1099.js";

describe("ssaSlug", () => {
  it("keeps the taxpayer's SSA-1099 on the key it always had", () => {
    expect(makeSocialSecurityFactKey(ssaSlug("taxpayer"))).toBe("payer.ssa.social_security");
  });

  it("gives the spouse's SSA-1099 its own key on a joint return", () => {
    expect(makeSocialSecurityFactKey(ssaSlug("spouse"))).toBe("payer.ssa-spouse.social_security");
  });
});

it("asks for printed box 1 and leaves ownership to the tool or the taxpayer", () => {
  const { instructions } = ssa1099Skill.skill;
  expect(instructions).toContain("beneficiaryName");
  expect(instructions).toMatch(/owner` only .*confirm/i);
  expect(instructions).not.toMatch(/set `owner` from/i);
});
