/* The forms that a K-1's items reach (k1Questions/formsOfRoute.ts): each is a form of the engine, so no gap is missed by a wrong id. */

import { expect, it } from "vitest";
import { FORMS_OF_ROUTE } from "../../src/k1Questions/formsOfRoute.js";
import { FORMS } from "../../src/registry.js";

it("names only forms of the engine", () => {
  const known = new Set(FORMS.map(({ formId }) => formId));
  const named = new Set(Object.values(FORMS_OF_ROUTE).flat());
  expect([...named].filter((formId) => !known.has(formId))).toEqual([]);
});
