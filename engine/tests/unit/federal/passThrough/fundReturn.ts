/*
 * A whole return with one partnership or S corporation K-1, for the tests of a
 * fund's items: the synthetic scenario ryma (tests/scenarios/synthetic/ryma)
 * with the boxes, the holding, the facts and the decisions given here.
 */

import {
  K1_CATEGORY,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeSCorporationK1FactKey,
  makeW2FactKey,
  type K1Box,
  type K1HoldingFactValue,
  type PartnershipK1FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { evaluateScenario, pendingInputs } from "../../../../src/index.js";
import { k1OpenQuestions } from "../../../../src/k1Questions/index.js";
import { decisionRow } from "../../../helpers/fixtureBuilders.js";
import { fundK1, rymaW2 } from "../../../scenarios/synthetic/ryma/facts.js";
import { rymaScenario as base } from "../../../scenarios/synthetic/ryma/index.js";

export const FUND_KEY = makePartnershipK1FactKey("fund");
export const S_CORPORATION_KEY = makeSCorporationK1FactKey("fund");
export const FUND_HOLDING_KEY = makeK1HoldingFactKey("fund");

export const fundFact = (category: string, key: string, value: unknown): TaxFactRow => ({
  ...base.facts[0]!,
  id: `f-${key}`,
  category,
  key,
  value,
});

/* A trading fund she does no work in, and a fund that holds investments. */
export const TRADES = { tradesFinancialInstruments: true, materiallyParticipated: false };
export const INVESTS = { tradesFinancialInstruments: false, materiallyParticipated: false };

const OWNER: K1HoldingFactValue = {
  owner: "taxpayer",
  allInvestmentAtRisk: true,
  partnershipBasisAtStart: 200000,
};

export interface FundCase {
  boxes: K1Box[];
  holding?: Partial<K1HoldingFactValue>;
  /* Other fields of the partnership's K-1 fact, such as its Schedule K-3. */
  k1?: Partial<PartnershipK1FactValue>;
  /* An S corporation's K-1 in place of the partnership's. */
  sCorporation?: boolean;
  wages?: number;
  /* Facts by key, in place of ryma's own or added to them. */
  facts?: TaxFactRow[];
  /* Decisions by key, in place of ryma's own or added to them. */
  decisions?: Record<string, unknown>;
}

function k1Facts({ boxes, holding, sCorporation, k1: more }: FundCase): TaxFactRow[] {
  const { form: _, partnerType: __, ...entity } = fundK1;
  const k1 = sCorporation
    ? { form: "1120-S", ...entity, allocationPercent: 1.5, boxes }
    : { ...fundK1, ...more, boxes };
  const basis = sCorporation ? { stockBasisAtStart: 200000 } : {};
  return [
    fundFact(K1_CATEGORY, sCorporation ? S_CORPORATION_KEY : FUND_KEY, k1),
    fundFact(K1_CATEGORY, FUND_HOLDING_KEY, { ...OWNER, ...basis, ...holding }),
  ];
}

/* The return, read by line: an amount, the line's own gap, and each form's missing inputs. */
export function fundReturn(given: FundCase) {
  const wages = given.wages ?? 450000;
  const w2 = { ...rymaW2, box1: wages, box3: Math.min(wages, 176100), box5: wages };
  const changed = [
    ...k1Facts(given),
    fundFact("wages", makeW2FactKey("yellow-house-surgical"), w2),
    ...(given.facts ?? []),
  ];
  const keys = new Set(changed.map(({ key }) => key));
  const kept = base.facts.filter(({ key, category }) => category !== K1_CATEGORY && !keys.has(key));
  const decided = Object.entries(given.decisions ?? {});
  const decisions = [
    ...base.decisions.filter(({ decisionKey }) => !decided.some(([key]) => key === decisionKey)),
    ...decided.map(([key, decision]) =>
      decisionRow({
        userId: base.userId,
        taxYear: base.taxYear,
        key,
        decision,
        rationale: "test",
      }),
    ),
  ];
  const result = evaluateScenario({
    filing: { id: "fund-return", taxYear: base.taxYear },
    facts: [...kept, ...changed],
    decisions,
    authEmail: null,
  });
  const { forms } = result;
  const cell = (id: string) =>
    forms.get(id.slice(0, id.indexOf(".")))?.fields.find((field) => field.fieldId === id)?.result;
  return {
    value: (id: string) => {
      const result = cell(id);
      return result?.ok ? result.value : undefined;
    },
    gap: (id: string) => {
      const result = cell(id);
      return result && !result.ok && result.unsupported === true ? result.reason : undefined;
    },
    files: (formId: string) => {
      const mustFile = forms.get(formId)?.mustFile;
      return mustFile?.ok === true && mustFile.value === true;
    },
    missing: (formId: string) => forms.get(formId)?.missingInputs ?? [],
    /* The K-1 answers that Cade asks for, by field. */
    asked: () => {
      const { filingInfo, facts } = result;
      const { pendingFacts } = pendingInputs(result);
      return k1OpenQuestions({ filingInfo, facts, pendingFacts }).flatMap(({ questions }) =>
        questions.flatMap(({ fields }) => fields as string[]),
      );
    },
  };
}
