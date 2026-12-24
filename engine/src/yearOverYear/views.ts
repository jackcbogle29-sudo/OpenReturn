/* Both years as the rules read them: last year's stored return, and this year's facts and lines. */

import {
  getDependentCareProviderFacts,
  isDividendFactKey,
  isInterestFactKey,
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
import { numberOrBlank, sum } from "../money.js";
import { filersOf, isSplit, type FilersChange } from "../worksheets/priorYear/index.js";
import { addressWords, hasHouseNumber, namesALease, payerWords, sameWords } from "./payerNames.js";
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
  /* One amount for each row or form. A kind with none: the page names the payer and prints no amount. */
  amounts: Partial<Record<AmountKind, number[]>>;
  /* The page does not tell which one it is: a blank line C of Schedule C, or a masked address. */
  isUnnamed: boolean;
  /* The code of the kind of business. */
  code?: string;
  endedLastYear?: boolean;
  /* Last year's held-back passive loss and depreciation, or what is stated for this year. */
  passiveLoss?: number;
  depreciation?: number;
}

/* A form that last year's return does not have is empty. */
export interface LastYear {
  year: number;
  /* How its filers became this year's. */
  filers: FilersChange;
  /* It was joint, and one of the two is not on this return: an amount of it can be the other's. */
  isSplit: boolean;
  form1040: Partial<Omit<PriorYearForm1040FactValue, "lines">>;
  lines: PriorYearForm1040FactValue["lines"];
  schedule1: Partial<PriorYearSchedule1FactValue>;
  schedule3: Partial<PriorYearSchedule3FactValue>;
  scheduleA: Partial<PriorYearScheduleAFactValue>;
  form540: PriorYearForm540FactValue["lines"];
  /* Where they lived: "NV". A copy can mask the address, and Form 540 is for residents of California. */
  state: string;
  recurring: Partial<PriorYearRecurringSourcesFactValue>;
  sources: Source[];
}

export interface ThisYear {
  scenario: ComparedScenario;
  /* Where they live: "NV". */
  state: string;
  sources: Source[];
  fact(key: string): unknown;
  /* The number stated for a fact. */
  amount(factKey: string): number | undefined;
  /* A line of this year's return. */
  line(fieldId: string): number | undefined;
  /* Any of these facts is stated, 0 included; a key that ends in "." is a prefix. */
  stated(...keysOrPrefixes: string[]): boolean;
}

/* A row of Schedule B that stands for payers on another page. */
const ON_ANOTHER_PAGE = /^\s*(see|attached|various|statement)\b/i;
/* The other rows that name no payer. */
const NOT_A_PAYER = /^\s*(less|sub-?total|total|nominee|accrued|amortiz\w*|form 8814)\b/i;
const namesAPayer = (name: string): boolean =>
  !ON_ANOTHER_PAGE.test(name) && !NOT_A_PAYER.test(name);

function source(
  family: SourceFamily,
  printedName: string | undefined,
  rest: Partial<Omit<Source, "family" | "name" | "words">> = {},
): Source {
  const name = (printedName ?? "").trim();
  const words = family === "rental" ? addressWords(name) : payerWords(name);
  const digits = rest.ein?.replace(/\D/g, "");
  return {
    amounts: {},
    isUnnamed: words.length === 0,
    ...rest,
    family,
    name,
    words,
    ein: digits?.length === 9 ? digits : undefined,
  };
}

/* With no address on the page, the reader's own words for the property stand in: they name no lease. */
function rentalSource(
  address: string | undefined,
  { description, ...rest }: Pick<Source, "passiveLoss" | "depreciation"> & { description?: string },
): Source {
  const name = address ?? description ?? "";
  const isUnnamed = !hasHouseNumber(name) && !namesALease(address ?? "");
  return source("rental", name, { ...rest, isUnnamed });
}

/* Rows of one payer are one source: two accounts at a bank, or several pages about one K-1. */
export function added(one: Source, other: Source): Source {
  const amounts = { ...one.amounts };
  for (const kind of Object.keys(other.amounts) as AmountKind[]) {
    amounts[kind] = [...(one.amounts[kind] ?? []), ...(other.amounts[kind] ?? [])];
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

export const sameName = (one: Source, other: Source): boolean => sameWords(one.words, other.words);

function onePerPayer(sources: readonly Source[]): Source[] {
  const out: Source[] = [];
  for (const next of sources) {
    const at = out.findIndex(
      (seen) => seen.family === next.family && !einsDiffer(seen, next) && sameName(seen, next),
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
    payers
      .filter(({ name }) => name)
      .map(({ name, ein, amount }) =>
        source(family, name, { ein, amounts: { [kind]: amount === undefined ? [] : [amount] } }),
      );
  const partnerships = k1s.map(({ entityName, ein, finalInPriorYear, suspendedPassiveLoss }) =>
    source("k1", entityName, {
      ein,
      endedLastYear: finalInPriorYear,
      passiveLoss: suspendedPassiveLoss,
    }),
  );
  /* A Schedule B row with a K-1's name is that K-1's income. */
  const isPayer = ({ name, words }: Source) =>
    namesAPayer(name) && !partnerships.some((k1) => sameWords(k1.words, words));
  return onePerPayer([
    ...of("wages", "other", recurring.w2Employers),
    ...of("investment", "interest", recurring.interestPayers).filter(isPayer),
    ...of("investment", "dividends", recurring.dividendPayers).filter(isPayer),
    ...partnerships,
    ...of("retirement", "other", recurring.retirementPayers),
    ...of("childcare", "other", recurring.childcareProviders),
    ...rentals.map(({ address, description, suspendedPassiveLoss, priorYearDepreciation }) =>
      rentalSource(address, {
        description,
        passiveLoss: suspendedPassiveLoss,
        depreciation: priorYearDepreciation,
      }),
    ),
    ...businesses.map(({ name, principalBusiness, businessCode: code, ein }) =>
      source("business", name || principalBusiness, { ein, code, isUnnamed: !name }),
    ),
  ]);
}

function thisYearsSources({ facts, filingInfo }: ComparedScenario): Source[] {
  const values = <Value>(isKind: (key: string) => boolean) =>
    facts.filter((fact) => isKind(fact.key)).map((fact) => fact.value as Value);
  const isInvestment = (key: string) => isInterestFactKey(key) || isDividendFactKey(key);
  /* The rows of this year's Schedule B, in dollars and with each K-1's. */
  const scheduleB = (kind: AmountKind, payers: typeof filingInfo.interestPayers = []) =>
    payers
      .filter((row) => !row.subtracted && namesAPayer(row.payerName))
      .map((row) =>
        source("investment", row.payerName, { amounts: { [kind]: [sum(row.amount)] } }),
      );
  const { holdings } = readK1HoldingFacts(facts);
  return onePerPayer([
    ...values<W2FactValue>(isW2FactKey).map((w2) =>
      source("wages", w2.employerName, { ein: w2.employerEin, amounts: { other: [w2.box1] } }),
    ),
    /* A form with no taxable interest or dividends has no row there, and it is in. */
    ...values<{ payerName: string }>(isInvestment).map((form) =>
      source("investment", form.payerName),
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
      source("retirement", form.payerName, {
        ein: form.payerTin,
        amounts: { other: [sum(form.box1)] },
      }),
    ),
    ...getDependentCareProviderFacts(facts).map(({ provider }) =>
      source("childcare", provider.name, { amounts: { other: [provider.amountPaid] } }),
    ),
    ...values<RentalFactValue>(isRentalFactKey).map((rental) =>
      rentalSource(rental.address?.street, {
        passiveLoss: rental.priorYearUnallowedLoss,
        /* The Form 4562 answers settle it like a stated amount. */
        depreciation: rental.depreciation ? 0 : rental.expenses?.depreciationOrDepletion,
      }),
    ),
    ...readBusinessFacts(facts).businesses.map(({ value }) =>
      source("business", value.name || value.activity, {
        ein: value.ein,
        code: value.code,
        isUnnamed: !value.name,
      }),
    ),
  ]);
}

/* Undefined when no return is on file for last year. */
export function readLastYear({ facts, filingInfo }: ComparedScenario): LastYear | undefined {
  const byKey = new Map(facts.map((fact) => [fact.key, fact.value]));
  const stored = <Form>(key: string) => (byKey.get(key) ?? {}) as Partial<Form>;
  const { lines = {}, ...form1040 } = stored<PriorYearForm1040FactValue>(LAST.form1040);
  const form540 = stored<PriorYearForm540FactValue>(LAST.form540);
  const year = form1040.returnYear ?? form540.returnYear;
  if (year === undefined) return undefined;
  const recurring = stored<PriorYearRecurringSourcesFactValue>(LAST.recurringSources);
  const filers = filersOf(form1040, filingInfo);
  return {
    year,
    filers,
    isSplit: isSplit(filers),
    form1040,
    lines,
    form540: form540.lines ?? {},
    state:
      form1040.address?.state?.trim().toUpperCase() || (form540.returnForm === "540" ? "CA" : ""),
    schedule1: stored(LAST.schedule1),
    schedule3: stored(LAST.schedule3),
    scheduleA: stored(LAST.scheduleA),
    recurring,
    sources: lastYearsSources(recurring, stored(LAST.entityCarryovers)),
  };
}

export function readThisYear(scenario: ComparedScenario): ThisYear {
  const { facts, forms, filingInfo } = scenario;
  const byKey = new Map(facts.map((fact) => [fact.key, fact.value]));
  return {
    scenario,
    state: (filingInfo.homeAddressState ?? "").trim().toUpperCase(),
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

/* What the payers named on a list add up to, and the income of the list's Form 1040 lines. */
export function namedIncome({ lines, recurring }: LastYear, list: PayerList) {
  const whole = {
    w2Employers: lines.line1z,
    interestPayers: lines.line2b,
    dividendPayers: lines.line3b,
    retirementPayers: sum(lines.line4b, lines.line5b),
  }[list];
  const rows = (recurring[list] ?? []).filter(({ name }) => !ON_ANOTHER_PAGE.test(name));
  return { rows, named: sum(...rows.map(({ amount }) => amount)), whole: whole ?? 0 };
}

export interface Drop {
  share: number;
  floor: number;
}

/*
 * The fall is at least both: a share of last year's amount, and a number of
 * dollars. A loss after a profit is a fall of both, but it is not a line that is
 * gone, which is a share of 1. A loss that shrinks is no fall: it is more income.
 */
export function dropped(prior: number, current: number, { share, floor }: Drop): boolean {
  if (prior < 0 && share < 1) return false;
  const left = share < 1 ? current : Math.abs(current);
  const fall = Math.abs(prior) - left;
  return fall >= floor && fall >= share * Math.abs(prior);
}
