/*
 * Form 8949 takes one box a page, so the return of 1040bench-tb-01 has three
 * copies: boxes A and D, box E, box K. The golden run checks the first copy
 * only; this file checks the other two against the answer key.
 */

import { expect, it } from "vitest";
import { loadFromFixtures } from "../../../../src/catalog.js";
import { evaluateForm } from "../../../../src/engine.js";
import { resolveFilingInfo } from "../../../../src/filingInfo.js";
import { getFormSpec } from "../../../../src/registry.js";
import { makeDecisionsView, makeFactsView } from "../../../../src/types.js";
import { catalogPath } from "../../../helpers/formPaths.js";
import { tb01Form8949Copies } from "../../../scenarios/1040bench-tb-01/expected.js";
import { tb01Scenario } from "../../../scenarios/1040bench-tb-01/index.js";

it("copies 2 and 3 of Form 8949 match the answer key of 1040bench-tb-01", async () => {
  const spec = getFormSpec("form-8949");
  spec.register?.();
  const catalog = await loadFromFixtures([catalogPath(spec)]);
  const { facts, decisions, taxYear } = tb01Scenario;
  const filingInfo = resolveFilingInfo({ facts, decisions });
  const views = { facts: makeFactsView(facts), decisions: makeDecisionsView(decisions) };
  expect(spec.copies?.count(filingInfo)).toBe(1 + tb01Form8949Copies.length);

  tb01Form8949Copies.forEach((expected, i) => {
    const copyInfo = spec.copies?.select(filingInfo, i + 1);
    const form = evaluateForm(spec.formId, { taxYear, ...views, filingInfo: copyInfo }, catalog);
    const values = Object.fromEntries(
      form.fields.map(({ fieldId, result }) => [fieldId, result.ok ? result.value : undefined]),
    );
    expect(values).toMatchObject(expected);
  });
});
