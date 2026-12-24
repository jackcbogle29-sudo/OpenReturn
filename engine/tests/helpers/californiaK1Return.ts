/*
 * Schedules K-1 on a California return, for the tests of FTB 3801 and of the lines
 * that read it. The base is tcb-ca-005 (single, no Schedule E); FEDERAL and
 * CALIFORNIA are its own income, which no K-1 changes.
 */

import {
  californiaBasisKeyOf,
  makeCaPassiveCarryoverKey,
  makeForm8949BoxDecisionKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeSCorporationK1FactKey,
  makeTradeFactKey,
  type K1Box,
  type K1HoldingFactValue,
} from "../../src/facts/index.js";
import type { AIDecisionRow, TaxFactRow } from "../../src/facts/rows.js";
import { k1OpenQuestions } from "../../src/index.js";
import { tcbCa005Scenario as base } from "../scenarios/tcb-ca-005/index.js";
import { scenarioHarness } from "./scenarioHarness.js";

const harness = scenarioHarness(base);
export const FEDERAL = 264_765;
export const CALIFORNIA = 247_884;

export const row = harness.row;

export interface K1 {
  boxes: K1Box[];
  /* Column (c) of the California K-1. */
  adjustment?: number;
  /* California's loss carried from 2024; null leaves the question open. */
  carried?: number | null;
  holding?: Partial<K1HoldingFactValue>;
  header?: object;
  sCorporation?: boolean;
  /* The whole interest sold: the gain on it, and California's basis (null: not stated). */
  sold?: { gain: number; basis: number; californiaBasis: number | null };
}

export const box1 = (amount: number): K1Box[] => [{ box: "1", amount }];
/* The owner works in the business, so nothing of it is passive. */
export const WORKS = { materiallyParticipated: true };

const k1KeyOf = (id: string, { sCorporation }: K1) =>
  sCorporation ? makeSCorporationK1FactKey(id) : makePartnershipK1FactKey(id);

const saleKeyOf = (id: string) => makeTradeFactKey("apex", id);

function saleFacts(id: string, { gain, basis, californiaBasis }: NonNullable<K1["sold"]>) {
  const key = saleKeyOf(id);
  const trade = {
    tradeId: id,
    description: `${id} units`,
    dateAcquired: "05/01/2018",
    dateSold: "11/14/2025",
    proceeds: basis + gain,
    costBasis: basis,
    noShareCount: true,
  };
  return [
    row("investment_income", key, trade),
    ...(californiaBasis === null
      ? []
      : [row("capital_gains", californiaBasisKeyOf(key), californiaBasis)]),
  ];
}

export function factsOf(id: string, k1: K1): TaxFactRow[] {
  const { boxes, adjustment = 0, carried = 0, holding, header, sCorporation, sold } = k1;
  const key = k1KeyOf(id, k1);
  const disposition: Partial<K1HoldingFactValue> = sold
    ? {
        disposedOfEntirely: true,
        gainOnDisposition: sold.gain,
        dispositionSaleKeys: [saleKeyOf(id)],
      }
    : {};
  return [
    row("k1", key, {
      ...(sCorporation
        ? { form: "1120-S", sharesAtStart: 100, sharesAtEnd: 100 }
        : { form: "1065", partnerType: "limited" }),
      entityName: `${id} Fund`,
      entityEin: `00-000${id.length}065`,
      boxes,
      ...header,
    }),
    row("k1", makeK1HoldingFactKey(id), {
      owner: "taxpayer",
      materiallyParticipated: false,
      realEstateProfessional: false,
      netIncomeSource: "none",
      allInvestmentAtRisk: true,
      ...(sCorporation ? { stockBasisAtStart: 90_000 } : { partnershipBasisAtStart: 90_000 }),
      californiaScheduleEAdjustment: adjustment,
      ...disposition,
      ...holding,
    }),
    ...(carried === null ? [] : [row("rental", makeCaPassiveCarryoverKey(key), carried)]),
    ...(sold ? saleFacts(id, sold) : []),
  ];
}

export function withK1s(
  k1s: Record<string, K1>,
  extra: TaxFactRow[] = [],
  decided: Record<string, unknown> = {},
) {
  const sold = Object.entries(k1s).filter(([, k1]) => k1.sold !== undefined);
  const decisions: Record<string, unknown> = {
    ...(sold.length > 0 ? { "decisions.scope.has_reportable_sales": true } : {}),
    ...Object.fromEntries(sold.map(([id]) => [makeForm8949BoxDecisionKey(id), "partII.boxF"])),
    ...decided,
  };
  const rows: AIDecisionRow[] = [
    ...base.decisions.filter(({ decisionKey }) => !(decisionKey in decisions)),
    ...Object.entries(decisions).map(([key, value]) => harness.decision(key, value)),
  ];
  return harness.evaluate(
    [...base.facts, ...Object.entries(k1s).flatMap(([id, k1]) => factsOf(id, k1)), ...extra],
    rows,
  );
}
export type Run = ReturnType<typeof withK1s>;

export const federalAgi = (run: Run) => run.value("form-1040", "line.11b");
export const californiaAgi = (run: Run) => run.value("form-540", "line.17_ca_agi");
export const agis = (run: Run) => [federalAgi(run), californiaAgi(run)];

export const side1 = (run: Run, line: string) => run.value("form-3801", `0.line.${line}`);
export const LINE_3 = "3_total_passive_income_or_loss";

/* Columns (c) and (d) of a row of the Schedule E adjustment worksheet. */
export const worksheetRow = (run: Run, row: number) =>
  ["california_amount_col_c", "federal_amount_col_d"].map((column) =>
    run.value("form-3801", `1.adjustment_worksheet.schedule_e_row${row}_${column}`),
  );

/* Why a field is a gap; undefined for an amount, a blank or a wait. */
export function gapOn(run: Run, formId: string, id: string): string | undefined {
  const result = run.field(formId, id);
  return result && !result.ok && result.unsupported === true ? result.reason : undefined;
}
export const lineFiveGap = (run: Run) => gapOn(run, "schedule-ca", "0.line.b5_additions");

/* The questions about the K-1s that the return waits for, by field, or by key for a fact of its own. */
export function questionsOf(run: Run): string[] {
  const { filingInfo, facts, forms } = run.result;
  const { pendingFacts } = run.pending;
  return k1OpenQuestions({ filingInfo, facts, pendingFacts, forms })
    .flatMap(({ questions }) => questions)
    .map(({ factKey, fields }) =>
      fields[0] === "whole_fact" ? factKey : `${factKey} ${fields.join()}`,
    );
}
