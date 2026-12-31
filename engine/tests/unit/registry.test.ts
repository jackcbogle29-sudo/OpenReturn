import { expect, it } from "vitest";
import { FEDERAL_FORMS } from "../../src/federal/index.js";
import { FORMS } from "../../src/registry.js";
import { CA_SPECS } from "../../src/state/ca/index.js";

it("registers only federal and then California forms in their declared order", () => {
  const expected = [...FEDERAL_FORMS, ...CA_SPECS];
  expect(FORMS).toHaveLength(expected.length);
  expected.forEach((spec, index) => expect(FORMS[index]).toBe(spec));
});
