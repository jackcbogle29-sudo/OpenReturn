/*
 * What closing the deductions conversation records and says. Every number is
 * the engine's: the comparison (Schedule A line 17, Schedule CA line 29) and
 * the item states. Pure: the close-deductions tool does the writes.
 */

import {
  DEDUCTION_ITEMS,
  pendingInputs,
  roundDollars,
  type EvaluatedScenario,
  type ItemId,
  type ItemState,
  type JurisdictionComparison,
} from "@openreturn/engine";

export const ITEMIZE_KEY = "decisions.itemize_vs_standard";
export const SCHEDULE_A_KEY = "decisions.scope.must_file_schedule_a";

export interface PlannedDecision {
  decisionKey: string;
  decision: string | boolean;
  rationale: string;
  supportingFactKeys: string[];
  confidence: "medium" | "high";
  dissentingConsiderations?: string;
}

/** An amount on an itemized return that the CPA checks against the taxpayer's records. */
export interface DeductionRecord {
  item: ItemId;
  title: string;
  amount: number;
  /** Where each amount came from: the document, or the taxpayer's words. */
  sourceNotes: string[];
}

export interface ClosingPlan {
  /** The one paragraph that goes back to the return's conversation. */
  summary: string;
  records: DeductionRecord[];
  /** The decisions to record. Empty when the recorded ones already say this. */
  decisions: PlannedDecision[];
  /**
   * Whether the cards this conversation made close with it. False while a
   * rough amount is in use: the requested document still brings its exact amount.
   */
  dismissRequests: boolean;
}

const wholeDollars = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
/* Rounded as the forms round: 16390.499999999996, a sum that ends in 50 cents, is $16,391. */
const dollars = (amount: number): string => `$${wholeDollars.format(roundDollars(amount))}`;

const itemizes = (side: JurisdictionComparison | undefined): boolean =>
  side?.recommendation === "itemize";

const amountKeysOf = (id: ItemId): string[] =>
  DEDUCTION_ITEMS.find((item) => item.id === id)!.amountKeys;

/* The sentence that states the result, by which return itemizes. */
function resultSentence(
  federal: JurisdictionComparison,
  ca: JurisdictionComparison | undefined,
): string {
  const fed = { itemized: dollars(federal.itemized), standard: dollars(federal.standard) };
  if (!ca) {
    return itemizes(federal)
      ? `You itemize on the federal return: ${fed.itemized} against the ${fed.standard} standard deduction.`
      : `You take the standard deduction on the federal return: ${fed.standard} against ${fed.itemized} itemized.`;
  }
  const cal = { itemized: dollars(ca.itemized), standard: dollars(ca.standard) };
  if (itemizes(federal) && itemizes(ca)) {
    return `You itemize on both returns: federal ${fed.itemized} against the ${fed.standard} standard deduction, California ${cal.itemized} against ${cal.standard}.`;
  }
  if (itemizes(federal)) {
    return `You itemize on the federal return (${fed.itemized} against the ${fed.standard} standard deduction) and take the standard deduction on the California return (${cal.standard} against ${cal.itemized} itemized).`;
  }
  if (itemizes(ca)) {
    return `You take the standard deduction on the federal return (${fed.standard} against ${fed.itemized} itemized) and itemize on the California return (${cal.itemized} against the ${cal.standard} standard deduction). Schedule A is still filled in: the California return starts from it.`;
  }
  return `You take the standard deduction on both returns: federal ${fed.standard} against ${fed.itemized} itemized, California ${cal.standard} against ${cal.itemized} itemized.`;
}

function recordsSentence(count: number): string {
  if (count === 0) return "";
  const records = count === 1 ? "1 record is" : `${count} records are`;
  return `${records} on the list for the CPA; nothing is attached to the return.`;
}

/* What the taxpayer must still know: the CPA's lines, and rough amounts that stay in use. */
function caveats(items: readonly ItemState[]): string[] {
  const forCpa = items
    .filter((item) => item.status === "for_cpa")
    .map((item) =>
      item.amount === undefined
        ? `The CPA figures this line: ${item.title}.`
        : `The CPA figures this line: ${item.title}. The comparison uses ${dollars(item.amount)}, the most it can be.`,
    );
  const assumed = items.filter((item) => item.status === "assumed").length;
  if (assumed === 0) return forCpa;
  const rough = assumed === 1 ? "1 rough amount is" : `${assumed} rough amounts are`;
  return [
    ...forCpa,
    `${rough} still in use. They do not change this result, but each needs its exact amount before the return is ready to file.`,
  ];
}

function recordsOf(scenario: EvaluatedScenario): DeductionRecord[] {
  return scenario.deductions.items
    .filter((item) => item.status === "exact" || item.status === "for_cpa")
    .filter((item) => (item.amount ?? 0) > 0 && amountKeysOf(item.id).length > 0)
    .map((item) => ({
      item: item.id,
      title: item.title,
      amount: item.amount!,
      sourceNotes: sourceNotesOf(scenario, amountKeysOf(item.id)),
    }));
}

/* Each note once: two amounts from one document (a Form 1098) carry the same note. */
function sourceNotesOf(scenario: EvaluatedScenario, factKeys: string[]): string[] {
  const notes = scenario.facts
    .filter((fact) => factKeys.includes(fact.key))
    .flatMap((fact) => (fact.sourceNote ? [fact.sourceNote] : []));
  return [...new Set(notes)];
}

function recorded(scenario: EvaluatedScenario, decisionKey: string): unknown {
  return scenario.decisions.find((decision) => decision.decisionKey === decisionKey)?.decision;
}

type Choice = "itemized" | "standard";

export const isChoice = (value: unknown): value is Choice =>
  value === "itemized" || value === "standard";

/* The engine files Schedule A for an itemized federal return, whatever is recorded. */
const filesScheduleA = (scenario: EvaluatedScenario, choice: Choice): boolean =>
  choice === "itemized" || recorded(scenario, SCHEDULE_A_KEY) === true;

/* What a deduction stated in part still misses: a Form 1098 without its loan balance. */
export const missingAmounts = ({ deductions }: EvaluatedScenario): string[] =>
  deductions.items.filter(({ status }) => status === "open").flatMap(({ missing }) => missing);

/* Why there is no comparison: a gap on Schedule A, an answer still open, or a return that has just begun. */
export function whyNotCompared(scenario: EvaluatedScenario): string {
  if (scenario.deductions.gap) return scenario.deductions.gap;
  const open = new Set([...pendingInputs(scenario).pendingFacts, ...missingAmounts(scenario)]);
  if (scenario.filingInfo.filingStatus && open.size > 0) {
    return `The return still waits for: ${[...open].join(", ")}.`;
  }
  return "The comparison needs the return's income and filing status. They come from the return's conversation: the income documents and the filing status.";
}

/* California itemizes, and cannot when Schedule A, which it starts from, does not file. */
const californiaLoses = (scenario: EvaluatedScenario, choice: Choice): boolean =>
  itemizes(scenario.deductions.comparison?.ca) && !filesScheduleA(scenario, choice);

/*
 * What a choice gives up on the amounts so far, in one sentence; undefined for
 * nothing. That is the larger federal deduction when it takes the smaller, and
 * California's itemized one.
 */
export function givenUp(scenario: EvaluatedScenario, choice: Choice): string | undefined {
  const { comparison, gap } = scenario.deductions;
  const { federal, ca } = comparison ?? {};
  if (!federal) return `The two deductions cannot be compared${gap ? `. ${gap}` : " yet."}`;
  const amounts = (name: string, side: JurisdictionComparison) =>
    `${name} ${dollars(side.itemized)} itemized, ${dollars(side.standard)} standard`;
  const lost = [
    ...(federal[choice] < Math.max(federal.itemized, federal.standard)
      ? [amounts("federal", federal)]
      : []),
    ...(ca && californiaLoses(scenario, choice) ? [amounts("California", ca)] : []),
  ];
  return lost.length > 0 ? `This gives up a larger deduction: ${lost.join("; ")}.` : undefined;
}

/* What can settle the choice instead: Schedule A for California's loss, or the answers a comparison waits for. */
export function otherWay(scenario: EvaluatedScenario, choice: Choice): string {
  const { comparison, gap } = scenario.deductions;
  if (!comparison?.federal) return gap ? "" : ` ${whyNotCompared(scenario)}`;
  if (!californiaLoses(scenario, choice)) return "";
  return ` For California to itemize alone, record ${SCHEDULE_A_KEY} true first.`;
}

/*
 * The recorded choice stands while it gives up nothing, or while the decision
 * carries the sentence that says what: record-ai-decision adds it once the taxpayer
 * was told. Other amounts make another sentence, so they ask again.
 */
export function choiceStands(scenario: EvaluatedScenario): boolean {
  const row = scenario.decisions.find(({ decisionKey }) => decisionKey === ITEMIZE_KEY);
  if (!isChoice(row?.decision)) return false;
  const lost = givenUp(scenario, row.decision);
  return lost === undefined || (row.dissentingConsiderations ?? "").includes(lost);
}

/* The smaller deduction the taxpayer keeps on purpose, and what it gives up. */
interface KeptSmaller {
  choice: Choice;
  lost: string;
}

function keptSmaller(scenario: EvaluatedScenario): KeptSmaller | undefined {
  if (!choiceStands(scenario)) return undefined;
  const choice = recorded(scenario, ITEMIZE_KEY) as Choice;
  const lost = givenUp(scenario, choice);
  return lost === undefined ? undefined : { choice, lost };
}

/* Schedule A files when either return itemizes: the California return starts from it. */
function scheduleADecision(
  scenario: EvaluatedScenario,
  itemizeValue: Choice,
  required: boolean,
): { decision: boolean; rationale: string } | undefined {
  if (filesScheduleA(scenario, itemizeValue) === required) return undefined;
  if (!required) {
    return { decision: false, rationale: "Neither return itemizes, so Schedule A does not file." };
  }
  return {
    decision: true,
    rationale:
      "The California return itemizes and starts from federal Schedule A, so Schedule A is filled in although the federal return takes the standard deduction.",
  };
}

/* A CPA line that can still flip the result lowers the confidence; rough amounts never get here. */
function confidenceOf(scenario: EvaluatedScenario) {
  const { comparison, items } = scenario.deductions;
  const deciding = new Set([
    ...(comparison?.federal?.decidingItems ?? []),
    ...(comparison?.ca?.decidingItems ?? []),
  ]);
  const titles = items.filter((item) => deciding.has(item.id)).map((item) => item.title);
  if (titles.length === 0) return { confidence: "high" as const };
  return {
    confidence: "medium" as const,
    dissentingConsiderations: `The result can change when the CPA settles: ${titles.join("; ")}.`,
  };
}

/* The sentence for a smaller deduction the taxpayer keeps. */
function keptSentence({ choice, lost }: KeptSmaller): string {
  const kept = choice === "standard" ? "the standard deduction" : "your itemized deductions";
  return `You keep ${kept}, as you asked. ${lost} To change that, say so in the return's conversation.`;
}

/* Undefined until the engine can compare the federal return. */
export function planClosing(scenario: EvaluatedScenario): ClosingPlan | undefined {
  const { comparison, items } = scenario.deductions;
  const federal = comparison?.federal;
  if (!federal) return undefined;
  const kept = keptSmaller(scenario);
  const either = kept
    ? filesScheduleA(scenario, kept.choice)
    : itemizes(federal) || itemizes(comparison?.ca);
  const records = either ? recordsOf(scenario) : [];
  const summary = [
    "Deductions are done.",
    kept ? keptSentence(kept) : resultSentence(federal, comparison?.ca),
    recordsSentence(records.length),
    ...caveats(items),
  ]
    .filter((sentence) => sentence !== "")
    .join(" ");

  const itemizeValue = itemizes(federal) ? "itemized" : "standard";
  const stated = new Set(scenario.facts.map((fact) => fact.key));
  const shared = {
    supportingFactKeys: items.flatMap((item) =>
      amountKeysOf(item.id).filter((key) => stated.has(key)),
    ),
    ...confidenceOf(scenario),
  };
  const scheduleA = scheduleADecision(scenario, itemizeValue, either);
  const decisions: PlannedDecision[] = [
    ...(recorded(scenario, ITEMIZE_KEY) === itemizeValue
      ? []
      : [{ decisionKey: ITEMIZE_KEY, decision: itemizeValue, rationale: summary, ...shared }]),
    ...(scheduleA ? [{ decisionKey: SCHEDULE_A_KEY, ...scheduleA, ...shared }] : []),
  ];
  const dismissRequests = items.every((item) => item.status !== "assumed");
  return { summary, records, decisions: kept ? [] : decisions, dismissRequests };
}
