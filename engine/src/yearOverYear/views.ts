/* Both years as the rules read them: last year's stored return, and this year's facts and lines. */

import {
  getDependentCareProviderFacts,
  isRentalFactKey,
  isRetirementDistributionFactKey,
  isW2FactKey,
  k1EntityIdOf,
  PRIOR_YEAR_RETURN_KEYS as LAST,
  makeK1HoldingFactKey,
  readBusinessFacts,
  readK1Facts,
  readK1HoldingFacts,
  type PriorYearEntityCarryoversFactValue,
  type PriorYearForm1040FactValue,
  type PriorYearForm540FactValue,
  type PriorYearPayer,
  type PriorYearRecurringSourcesFactValue,
  type PriorYearSchedule1FactValue,
  type PriorYearSchedule3FactValue,
  type PriorYearScheduleAFactValue,
  type RentalFactValue,
  type RetirementDistributionFactValue,
  type W2FactValue,
} from "../facts/index.js";
import { numberOrBlank, sum, sumOrBlank } from "../money.js";
import { addressWords, payerWords, sameWords } from "./payerNames.js";
import type { ComparedScenario, PayerList, SourceFamily } from "./types.js";

/* Interest and dividends stay apart: a broker's dividends can stop while its interest goes on. */
export type AmountKind = "interest" | "dividends" | "other";

export interface Source {
  family: SourceFamily;
  name: string;
  /* The words of the name, or of a rental's address: what is matched. */
  words: string[];
  /* The nine digits; absent when the page masks them. */
  ein?: string;
  /* A kind with no amount: the page names the payer and prints none. */
  amounts: Partial<Record<AmountKind, number | undefined>>;
  endedLastYear?: boolean;
  /* Last year's held-back passive loss and depreciation, or what is stated for this year. */
  passiveLoss?: number;
  depreciation?: number;
}

/* A form that last year's return does not have is empty. */
export interface LastYear {
  year: number;
  form1040: Partial<Omit<PriorYearForm1040FactValue, "lines">>;
  lines: PriorYearForm1040FactValue["lines"];
  schedule1: Partial<PriorYearSchedule1FactValue>;
  schedule3: Partial<PriorYearSchedule3FactValue>;
  scheduleA: Partial<PriorYearScheduleAFactValue>;
  form540: PriorYearForm540FactValue["lines"];
  recurring: Partial<PriorYearRecurringSourcesFactValue>;
  sources: Source[];
}

export interface ThisYear {
  scenario: ComparedScenario;
  sources: Source[];
  fact(key: string): unknown;
  /* The number stated for a fact. */
  amount(factKey: string): number | undefined;
  /* A line of this year's return. */
  line(fieldId: string): number | undefined;
  /* Any of these facts is stated, 0 included; a key that ends in "." is a prefix. */
  stated(...keysOrPrefixes: string[]): boolean;
}

/* Rows of Schedule B that name no payer. */
const NOT_A_PAYER =
  /^\s*(see|less|sub-?total|total|attached|various|nominee|statement|accrued|amortiz\w*|form 8814)\b/i;

function source(
  family: SourceFamily,
  printedName: string | undefined,
  rest: Partial<Omit<Source, "family" | "name" | "words">> = {},
): Source {
  const name = (printedName ?? "").trim();
  const digits = rest.ein?.replace(/\D/g, "");
  return {
    amounts: {},
    ...rest,
    family,
    name,
    words: family === "rental" ? addressWords(name) : payerWords(name),
    ein: digits?.length === 9 ? digits : undefined,
  };
}

/* Rows of one payer are one source: two accounts at a bank, or several pages about one K-1. */
export function added(one: Source, other: Source): Source {
  const amounts = { ...one.amounts };
  for (const kind of Object.keys(other.amounts) as AmountKind[]) {
    amounts[kind] = sumOrBlank(one.amounts[kind], other.amounts[kind]);
  }
  return {
    ...one,
    ein: one.ein ?? other.ein,
    amounts,
    endedLastYear: one.endedLastYear || other.endedLastYear,
    passiveLoss: one.passiveLoss ?? other.passiveLoss,
    depreciation: one.depreciation ?? other.depreciation,
  };
}

export const einsDiffer = (one: Source, other: Source): boolean =>
  one.ein !== undefined && other.ein !== undefined && one.ein !== other.ein;

function onePerPayer(sources: readonly Source[]): Source[] {
  const out: Source[] = [];
  for (const next of sources) {
    const at = out.findIndex(
      (seen) =>
        seen.family === next.family && !einsDiffer(seen, next) && sameWords(seen.words, next.words),
    );
    if (at === -1) out.push(next);
    else out[at] = added(out[at]!, next);
  }
  return out;
}

function lastYearsSources(
  recurring: LastYear["recurring"],
  { k1s = [], rentals = [], businesses = [] }: Partial<PriorYearEntityCarryoversFactValue>,
): Source[] {
  const of = (family: SourceFamily, kind: AmountKind, payers: PriorYearPayer[] = []) =>
    payers.map((payer) => {
      /* A return read before the amounts were kept lists bare names. */
      const { name, ein, amount }: PriorYearPayer =
        typeof payer === "string" ? { name: payer } : payer;
      return source(family, name, { ein, amounts: { [kind]: amount } });
    });
  const partnerships = k1s.map(({ entityName, ein, finalInPriorYear, suspendedPassiveLoss }) =>
    source("k1", entityName, {
      ein,
      endedLastYear: finalInPriorYear,
      passiveLoss: suspendedPassiveLoss,
    }),
  );
  /* A Schedule B row with a K-1's name is that K-1's income. */
  const isPayer = ({ name, words }: Source) =>
    !NOT_A_PAYER.test(name) && !partnerships.some((k1) => sameWords(k1.words, words));
  return onePerPayer([
    ...of("wages", "other", recurring.w2Employers),
    ...of("investment", "interest", recurring.interestPayers).filter(isPayer),
    ...of("investment", "dividends", recurring.dividendPayers).filter(isPayer),
    ...partnerships,
    ...of("retirement", "other", recurring.retirementPayers),
    ...of("childcare", "other", recurring.childcareProviders),
    ...rentals.map(({ address, description, suspendedPassiveLoss, priorYearDepreciation }) =>
      source("rental", address ?? description, {
        passiveLoss: suspendedPassiveLoss,
        depreciation: priorYearDepreciation,
      }),
    ),
    ...businesses.map(({ name, principalBusiness, ein }) =>
      source("business", name || principalBusiness, { ein }),
    ),
  ]);
}

function thisYearsSources({ facts, filingInfo }: ComparedScenario): Source[] {
  const values = <Value>(isKind: (key: string) => boolean) =>
    facts.filter((fact) => isKind(fact.key)).map((fact) => fact.value as Value);
  /* The rows of this year's Schedule B, in dollars and with each K-1's. */
  const scheduleB = (kind: AmountKind, payers: typeof filingInfo.interestPayers = []) =>
    payers
      .filter((row) => !row.subtracted && !NOT_A_PAYER.test(row.payerName))
      .map((row) => source("investment", row.payerName, { amounts: { [kind]: row.amount } }));
  const { holdings } = readK1HoldingFacts(facts);
  return onePerPayer([
    ...values<W2FactValue>(isW2FactKey).map((w2) =>
      source("wages", w2.employerName, { ein: w2.employerEin, amounts: { other: w2.box1 } }),
    ),
    ...scheduleB("interest", filingInfo.interestPayers),
    ...scheduleB("dividends", filingInfo.dividendPayers),
    ...readK1Facts(facts).k1s.map(({ key, value }) =>
      source("k1", value.entityName, {
        ein: value.entityEin,
        passiveLoss: holdings.get(makeK1HoldingFactKey(k1EntityIdOf(key)!))?.carriedLosses?.passive,
      }),
    ),
    ...values<RetirementDistributionFactValue>(isRetirementDistributionFactKey).map((form) =>
      source("retirement", form.payerName, { ein: form.payerTin, amounts: { other: form.box1 } }),
    ),
    ...getDependentCareProviderFacts(facts).map(({ provider }) =>
      source("childcare", provider.name, { amounts: { other: provider.amountPaid } }),
    ),
    ...values<RentalFactValue>(isRentalFactKey).map((rental) =>
      source("rental", rental.address?.street, {
        passiveLoss: rental.priorYearUnallowedLoss,
        /* The Form 4562 answers settle it like a stated amount. */
        depreciation: rental.depreciation ? 0 : rental.expenses?.depreciationOrDepletion,
      }),
    ),
    ...readBusinessFacts(facts).businesses.map(({ value }) =>
      source("business", value.name ?? value.activity, { ein: value.ein }),
    ),
  ]);
}

/* Undefined when no return is on file for last year. */
export function readLastYear({ facts }: ComparedScenario): LastYear | undefined {
  const byKey = new Map(facts.map((fact) => [fact.key, fact.value]));
  const stored = <Form>(key: string) => (byKey.get(key) ?? {}) as Partial<Form>;
  const { lines = {}, ...form1040 } = stored<PriorYearForm1040FactValue>(LAST.form1040);
  const form540 = stored<PriorYearForm540FactValue>(LAST.form540);
  const year = form1040.returnYear ?? form540.returnYear;
  if (year === undefined) return undefined;
  const recurring = stored<PriorYearRecurringSourcesFactValue>(LAST.recurringSources);
  return {
    year,
    form1040,
    lines,
    form540: form540.lines ?? {},
    schedule1: stored(LAST.schedule1),
    schedule3: stored(LAST.schedule3),
    scheduleA: stored(LAST.scheduleA),
    recurring,
    sources: lastYearsSources(recurring, stored(LAST.entityCarryovers)),
  };
}

export function readThisYear(scenario: ComparedScenario): ThisYear {
  const { facts, forms } = scenario;
  const byKey = new Map(facts.map((fact) => [fact.key, fact.value]));
  return {
    scenario,
    sources: thisYearsSources(scenario),
    fact: (key) => byKey.get(key),
    amount: (key) => numberOrBlank(byKey.get(key)),
    line: (fieldId) => {
      const fields = forms.get(fieldId.split(".")[0]!)?.fields;
      const result = fields?.find((field) => field.fieldId === fieldId)?.result;
      return result?.ok ? numberOrBlank(result.value) : undefined;
    },
    stated: (...wanted) =>
      facts.some(({ key }) =>
        wanted.some((start) => (start.endsWith(".") ? key.startsWith(start) : key === start)),
      ),
  };
}

/* What a list of last year's payers adds up to, and the income of its Form 1040 lines. */
export function namedIncome({ lines, recurring }: LastYear, list: PayerList) {
  const whole = {
    w2Employers: lines.line1z,
    interestPayers: lines.line2b,
    dividendPayers: lines.line3b,
    retirementPayers: sum(lines.line4b, lines.line5b),
  }[list];
  const named = sum(...(recurring[list] ?? []).map(({ amount }) => amount));
  return { named, whole: whole ?? 0 };
}

export interface Drop {
  share: number;
  floor: number;
}

/* The fall is at least both: a share of last year's amount, and a number of dollars. */
export function dropped(prior: number, current: number, { share, floor }: Drop): boolean {
  const fall = Math.abs(prior) - Math.abs(current);
  return fall >= floor && fall >= share * Math.abs(prior);
}
