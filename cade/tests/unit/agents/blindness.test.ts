import { expect, it } from "vitest";
import { cadeInstructions } from "../../../src/agents/cade.instructions";

it("explains how blindness affects the federal standard deduction", () => {
  const guidance = cadeInstructions
    .split("\n")
    .find((line) => line.startsWith("- **Visual impairment**"));
  expect(guidance).not.toMatch(/not supported|unsupported/i);
  expect(guidance).toContain("blindness raises the federal standard deduction");
});
