/*
 * A whole return with one trust K-1, for the trust tests: the synthetic mat
 * couple (tests/scenarios/synthetic/mat), with one W-2 and the K-1 given here
 * in place of their own income.
 */

import {
  K1_CATEGORY,
  makeK1HoldingFactKey,
  makeTrustK1FactKey,
  makeW2FactKey,
  MORTGAGE_KEYS,
  STATE_INCOME_TAX_KEYS,
  type K1Box,
  type K1HoldingFactValue,
  type W2FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { evaluateScenario, pendingInputs } from "../../../../src/index.js";
import { roundDollars } from "../../../../src/money.js";
import { decisionRow } from "../../../helpers/fixtureBuilders.js";
import { matScenario as base } from "../../../scenarios/synthetic/mat/index.js";

export const TRUST_K1_KEY = makeTrustK1FactKey("ash");
export const TRUST_HOLDING_KEY = makeK1HoldingFactKey("ash");

export const trustFact = (category: string, key: string, value: unknown): TaxFactRow => ({
  ...base.facts[0]!,
  id: `f-${key}`,
  category,
  key,
  value,
});

/* Regular Medicare tax is 1.45%; an employer adds 0.9% of wages over $200,000 to box 6. */
function w2(wages: number): W2FactValue {
  const matW2 = base.facts.find((row) => row.category === "wages")!.value as W2FactValue;
  const box6 = roundDollars(wages * 0.0145 + Math.max(0, wages - 200000) * 0.009);
  return { ...matW2, box1: wages, box3: Math.min(wages, 176100), box5: wages, box6, box12: [] };
}

export const CHARITABLE_CASH = 30000;
export const ITEMIZED = { "decisions.itemize_vs_standard": "itemized" };

/* The couple's own Schedule A answers: real estate tax, $300 of personal property tax, and cash gifts. */
export const itemizedFacts = (realEstateTax: number): TaxFactRow[] => [
  trustFact("medical", "medical.expenses_total", 0),
  trustFact("state_local_tax", STATE_INCOME_TAX_KEYS.estimatedPayments, 0),
  trustFact("state_local_tax", STATE_INCOME_TAX_KEYS.priorYearBalancePaid, 0),
  trustFact("state_local_tax", "state_local_tax.real_estate", realEstateTax),
  trustFact("state_local_tax", "state_local_tax.personal_property", 300),
  trustFact("mortgage", MORTGAGE_KEYS.interestForm1098, 0),
  trustFact("mortgage", MORTGAGE_KEYS.interestNotForm1098, 0),
  trustFact("mortgage", MORTGAGE_KEYS.pointsNotForm1098, 0),
  trustFact("charitable", "charitable.cash", CHARITABLE_CASH),
  trustFact("charitable", "charitable.noncash", 0),
  trustFact("charitable", "charitable.carryover", 0),
  trustFact("charitable", "charitable.all_to_fifty_percent_organizations", true),
];

export interface TrustCase {
  boxes: K1Box[];
  holding?: Partial<K1HoldingFactValue>;
  wages?: number;
  facts?: TaxFactRow[];
  /* Decisions by key, in place of the couple's own. */
  decisions?: Record<string, unknown>;
}

const OWN_CATEGORIES = ["wages", "investment_income", K1_CATEGORY];

export function trustReturn({ boxes, holding, wages = 450000, ...extra }: TrustCase) {
  const k1 = {
    form: "1041",
    entityName: "Ash Family Trust",
    entityEin: "00-0004242",
    finalK1: true,
    boxes,
  };
  const facts = [
    ...base.facts.filter((row) => !OWN_CATEGORIES.includes(row.category)),
    trustFact("wages", makeW2FactKey("job"), w2(wages)),
    trustFact(K1_CATEGORY, TRUST_K1_KEY, k1),
    trustFact(K1_CATEGORY, TRUST_HOLDING_KEY, { owner: "taxpayer", ...holding }),
    ...(extra.facts ?? []),
  ];
  const decided = Object.entries(extra.decisions ?? {}).map(([key, decision]) =>
    decisionRow({
      userId: base.userId,
      taxYear: base.taxYear,
      key,
      decision,
      rationale: "test",
    }),
  );
  const replaced = decided.map((row) => row.decisionKey);
  const result = evaluateScenario({
    filing: { id: "trust-test", taxYear: base.taxYear },
    facts,
    decisions: [...base.decisions.filter((row) => !replaced.includes(row.decisionKey)), ...decided],
    authEmail: null,
  });
  const field = (id: string) =>
    result.forms.get(id.split(".")[0]!)?.fields.find((entry) => entry.fieldId === id)?.result;
  return {
    result,
    /* A line's value; undefined while it is blank or a gap. */
    value: (id: string) => {
      const found = field(id);
      return found?.ok ? found.value : undefined;
    },
    /* A line's gap text; undefined when it is no gap. */
    gap: (id: string) => {
      const found = field(id);
      return found?.ok === false && found.unsupported === true ? found.reason : undefined;
    },
    files: (formId: string) => result.filingInfo.mustFile?.[formId]?.value === true,
    pending: pendingInputs(result).pendingFacts,
    missing: (formId: string) => result.forms.get(formId)?.missingInputs ?? [],
  };
}
