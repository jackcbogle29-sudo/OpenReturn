/*
 * Engine public API: evaluateScenario, then renderForm. The engine reads no
 * database and no files. Callers pass fact, assumption and decision rows
 * newest-first, and supply blank PDFs through a BlankPdfLoader.
 */

import { fillGaps } from "./assumptions.js";
import { evaluateDeductions, type DeductionsSummary } from "./deductions/evaluate.js";
import { bindingKind as registeredBindingKind } from "./engine.js";
import { evaluateForms } from "./evaluateForms.js";
import { CA_RETURN_AMOUNT_KEYS } from "./facts/kinds/caReturnAmounts.js";
import type { AIDecisionRow, TaxFactRow } from "./facts/rows.js";
import type { FilingInfo } from "./filingInfo.js";
import { incomeForForms } from "./incomeForForms.js";
import { catalog as bundledCatalog, getFormSpec, registerAllForms } from "./registry.js";
import { type RenderedWidget } from "./render/fillFromCatalog.js";
import { renderFormCopies } from "./render/renderCopies.js";
import type { RequiredAttachment } from "./requiredAttachments.js";
import type { AnyFormField, DerivationContext, EvaluatedForm } from "./types.js";
import { resolvePriorYearFacts } from "./worksheets/priorYear/index.js";

export {
  ASSUMABLE_KEYS,
  DEDUCTION_ITEMS,
  type DeductionItem,
  type ItemId,
} from "./deductions/catalog.js";
export type { DeductionsComparison, JurisdictionComparison } from "./deductions/compare.js";
export type { DeductionsSummary } from "./deductions/evaluate.js";
export type { ItemState, ItemStatus } from "./deductions/items.js";
// Which Form 8949 column (f) codes let column (g) hold -0- (Cade's sale ingest nets a wash sale onto them).
export { zeroAmountAllowed } from "./federal/8949/lines.js";
export { termOfDates } from "./federal/8949/term.js";
export {
  k1OpenQuestions,
  type K1AnswerField,
  type K1OpenQuestions,
  type K1Question,
} from "./k1Questions/index.js";
export {
  changesK1Input,
  outdatedK1Answers,
  type TakenBackK1Answer,
} from "./k1Questions/outdated.js";
export { sum } from "./money.js";
export { pendingInputs, readyToFile, type PendingInputs } from "./pendingInputs.js";
export { FORMS, getFormSpec, type FormSpec } from "./registry.js";
export type { AttachmentKind, RequiredAttachment } from "./requiredAttachments.js";
export type { AnyFormField, BaseFormField, EngineDerivation, EvaluatedForm } from "./types.js";
export { ssnOf } from "./values.js";
export {
  computeCapitalLossCarryoverFrom2024,
  computePriorYearCaTax,
  computePriorYearFederalTax,
  priorYearWorkpaper,
  resolvePriorYearFacts,
  type CapitalLossCarryoverResult,
  type CarryforwardCandidate,
  type CarryforwardStatus,
  type DerivedPriorYearFact,
  type PriorYearActivitySignals,
  type PriorYearCaTaxResult,
  type PriorYearFederalTaxResult,
  type PriorYearIncomeRow,
  type PriorYearWorkpaper,
  type ResolvedPriorYearFacts,
} from "./worksheets/priorYear/index.js";

export type { RealEstateSaleWait } from "./federal/schedule-d/realEstateSales.js";
export { realEstateSaleWaits } from "./federal/schedule-d/realEstateWaits.js";

/* Which kind of rule a catalog field has: a binding, an unsupported reason, or none yet. */
export function bindingKind(fieldId: string): "binding" | "unsupported" | undefined {
  registerAllForms();
  return registeredBindingKind(fieldId);
}

export interface EngineFiling {
  id: string;
  taxYear: number;
}

export interface ScenarioInputs {
  filing: EngineFiling;
  /** Newest-first. The engine supersedes. */
  facts: TaxFactRow[];
  /**
   * Numbers for calculations only, in the fact row shape, newest-first. Each one
   * fills a key with no fact; a fact always wins (assumptions.ts).
   */
  assumptions?: TaxFactRow[];
  decisions: AIDecisionRow[];
  authEmail?: string | null;
}

export interface EvaluatedScenario {
  filing: EngineFiling;
  /** The facts only, superseded. The forms also read the assumptions in use. */
  facts: TaxFactRow[];
  /** Assumptions whose key has no fact: while any is here, the return is not ready to file. */
  assumptionsInUse: TaxFactRow[];
  /** What the income facts wait for (incomeForForms.ts): each is a pending fact. */
  incomeWaitingFor: string[];
  decisions: AIDecisionRow[];
  filingInfo: FilingInfo;
  authEmail: string | null;
  forms: Map<string, EvaluatedForm<AnyFormField>>;
  /* The documents the return must include that are not a form; one with no documentId is a pending fact. */
  attachments: RequiredAttachment[];
  ctx: DerivationContext;
  /** The deductions catalog's item states and the itemized-or-standard comparison (#92). */
  deductions: DeductionsSummary;
}

export type BlankPdfLoader = (form: {
  relativeDir: string;
  taxYear: number;
}) => Promise<Uint8Array>;

export interface RenderedForm {
  pdfBytes: Buffer;
  rendered: Map<string, RenderedWidget[]>;
  warnings: string[];
}

function supersede<T>(rows: T[], keyer: (row: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const row of rows) {
    const key = keyer(row);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out;
}

export function evaluateScenario(inputs: ScenarioInputs): EvaluatedScenario {
  const { filing, authEmail = null } = inputs;
  /*
   * A null as the newest fact of a key takes the value back. A form
   * asks for it again only when the return needs that answer.
   */
  const newest = supersede(inputs.facts, (fact) => fact.key);
  const facts = newest.filter(({ value }) => value !== null);
  /*
   * The total on Form 592-B can include withholding unrelated to the
   * last K-1. Its withdrawal means "confirm the total", even with no
   * remaining K-1. Keep that signal for the forms only, never as an amount.
   */
  const confirmWithholding = newest.find(
    (fact) => fact.key === CA_RETURN_AMOUNT_KEYS.withholding592B && fact.value === null,
  );
  const priorYear = resolvePriorYearFacts(facts);
  const assumptions = supersede(inputs.assumptions ?? [], (assumption) => assumption.key);
  const filled = fillGaps(priorYear.facts, assumptions);
  const decisions = supersede(inputs.decisions, (decision) => decision.decisionKey);
  const { waitingFor } = incomeForForms(filled.facts);

  const { filingInfo, ctx, forms, attachments } = evaluateForms(
    filing.taxYear,
    confirmWithholding ? [...filled.facts, confirmWithholding] : filled.facts,
    decisions,
  );
  const deductions = evaluateDeductions({
    taxYear: filing.taxYear,
    facts: filled.facts,
    assumedKeys: new Set(filled.assumptionsInUse.map((assumption) => assumption.key)),
    decisions,
  });

  const { assumptionsInUse } = filled;
  return {
    filing,
    facts,
    assumptionsInUse,
    incomeWaitingFor: waitingFor,
    decisions,
    filingInfo,
    authEmail,
    forms,
    attachments,
    ctx,
    deductions,
  };
}

// A non-empty warnings list means a soft regression.
export async function renderForm(
  scenario: EvaluatedScenario,
  formId: string,
  loadBlankPdf: BlankPdfLoader,
): Promise<RenderedForm> {
  const spec = getFormSpec(formId);
  const form = scenario.forms.get(formId);
  if (!form) {
    throw new Error(
      `renderForm: no evaluation result for formId "${formId}". ` +
        `Was evaluateScenario called with a registry that includes this form?`,
    );
  }
  const blankPdfBytes = await loadBlankPdf({
    relativeDir: spec.relativeDir,
    taxYear: scenario.filing.taxYear,
  });
  return renderFormCopies({
    spec,
    form,
    ctx: scenario.ctx,
    catalog: bundledCatalog,
    blankPdfBytes,
    forms: scenario.forms,
  });
}
