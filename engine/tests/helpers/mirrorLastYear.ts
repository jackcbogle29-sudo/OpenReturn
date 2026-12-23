/*
 * A 2025 return written down as the 2024 return of the same people: what the
 * prior-year reader would store had nothing changed in a year. A question about
 * the pair is then a false alarm, and a document taken out of 2025 is a missing
 * form that the year-over-year check must find.
 */

import {
  getDependentCareProviderFacts,
  getDependentFacts,
  isRentalFactKey,
  isRetirementDistributionFactKey,
  isW2FactKey,
  k1EntityIdOf,
  makeK1HoldingFactKey,
  PRIOR_YEAR_RETURN_CATEGORY,
  PRIOR_YEAR_RETURN_KEYS,
  readBusinessFacts,
  readK1Facts,
  readK1HoldingFacts,
  type PriorYearPayer,
  type RentalFactValue,
  type RetirementDistributionFactValue,
  type TaxFactRow,
  type W2FactValue,
} from "../../src/facts/index.js";
import type { FilingInfo } from "../../src/filingInfo.js";
import type { EvaluatedScenario } from "../../src/index.js";
import { numberOrBlank, roundToPlaces, sum } from "../../src/money.js";
import { resolvePriorYearFacts } from "../../src/worksheets/priorYear/index.js";

/* Line of the stored 2024 return -> line of the 2025 return. */
const FORM_1040 = {
  line1z: "line.1z",
  line2a: "line.2a",
  line2b: "line.2b",
  line3a: "line.3a",
  line3b: "line.3b",
  line4b: "line.4b",
  line5b: "line.5b",
  line6a: "line.6a",
  line6b: "line.6b",
  line7: "line.7a",
  line8: "line.8",
  line9: "line.9",
  line10: "line.10",
  line11: "line.11a",
  line12: "line.12e",
  line15: "line.15",
  line16: "line.16",
  line22: "line.22",
  line23: "line.23",
  line24: "line.24",
  line25d: "line.25d",
  line26: "line.26",
  line27: "line.27a",
  line28: "line.28",
  line29: "line.29",
  line31: "line.31",
};
const SCHEDULE_1 = {
  line2a: "0.line.2a",
  line6: "0.line.6",
  line8z: "0.line.9",
  line13: "1.line.13",
  line16: "1.line.16",
  line17: "1.line.17",
  line19a: "1.line.19a",
  line20: "1.line.20",
  line21: "1.line.21",
};
const SCHEDULE_3 = { line2: "0.line.2", line3: "0.line.3" };
const SCHEDULE_A = {
  line5a: "0.line.5a_state_local_income_or_sales_tax",
  line5b: "0.line.5b_real_estate_taxes",
  line5d: "0.line.5d_total_state_local_taxes",
  line5e: "0.line.5e_salt_cap",
  line8a: "0.line.8a_mortgage_interest_form1098",
  line11: "0.line.11_gifts_cash_check",
  line12: "0.line.12_gifts_other_than_cash",
  line17: "0.line.17_total_itemized_deductions",
};

export interface MirrorOptions {
  /* The packet holds the Form W-2 and 1099-R copies: Form 1040 alone names no payer. */
  namesEmployers?: boolean;
}

export function mirrorLastYear(
  { facts, forms, filingInfo }: EvaluatedScenario,
  { namesEmployers = true }: MirrorOptions = {},
): TaxFactRow[] {
  const linesOf = (formId: string, ids: Record<string, string>): Record<string, number> => {
    const results = new Map(
      forms.get(formId)?.fields.map(({ fieldId, result }) => [fieldId, result]) ?? [],
    );
    const lines = Object.entries(ids).flatMap(([name, id]) => {
      const result = results.get(`${formId}.${id}`);
      const amount = result?.ok ? numberOrBlank(result.value) : undefined;
      return amount ? [[name, amount] as const] : [];
    });
    return Object.fromEntries(lines);
  };
  const values = <Value>(isKind: (key: string) => boolean) =>
    facts.filter(({ key }) => isKind(key)).map(({ value }) => value as Value);
  const payer = (name: string, amount: number, ein?: string): PriorYearPayer => ({
    name,
    amount: roundToPlaces(amount, 0),
    ein,
  });
  /* The rows of this year's Schedule B, a K-1's included, named only above $1,500. */
  const scheduleB = (rows: FilingInfo["interestPayers"] = []) => {
    const payers = rows
      .filter((row) => !row.subtracted)
      .map((row) => payer(row.payerName, sum(row.amount)));
    return sum(...payers.map(({ amount }) => amount)) > 1500 ? payers : undefined;
  };
  const { holdings } = readK1HoldingFacts(facts);
  const itemized = filingInfo.useItemizedDeductions === true;

  const values2024 = {
    form1040: {
      filingStatus: filingInfo.filingStatus,
      address: { state: filingInfo.homeAddressState },
      dependents: getDependentFacts(facts).map(({ dependent }) => ({
        firstName: dependent.firstName,
        lastName: dependent.lastName,
      })),
      itemized,
      lines: linesOf("form-1040", FORM_1040),
    },
    schedule1: linesOf("schedule-1", SCHEDULE_1),
    schedule3: linesOf("schedule-3", SCHEDULE_3),
    ...(itemized ? { scheduleA: linesOf("schedule-a", SCHEDULE_A) } : {}),
    form540: {
      returnForm: "540",
      lines: linesOf("form-540", {
        line97: "line.97_overpaid_tax",
        line98: "line.98_applied_to_2026_estimated_tax",
      }),
    },
    recurringSources: {
      interestPayers: scheduleB(filingInfo.interestPayers),
      dividendPayers: scheduleB(filingInfo.dividendPayers),
      childcareProviders: getDependentCareProviderFacts(facts).map(({ provider }) =>
        payer(provider.name, provider.amountPaid),
      ),
      ...(namesEmployers
        ? {
            w2Employers: values<W2FactValue>(isW2FactKey).map((w2) =>
              payer(w2.employerName, w2.box1, w2.employerEin),
            ),
            retirementPayers: values<RetirementDistributionFactValue>(
              isRetirementDistributionFactKey,
            ).map((form) => payer(form.payerName, sum(form.box1), form.payerTin)),
          }
        : {}),
      hasHouseholdEmployee: facts.some(({ category }) => category === "household_employment"),
      hasForeignAccounts: filingInfo.hasForeignFinancialAccount === true,
    },
    entityCarryovers: {
      k1s: readK1Facts(facts).k1s.map(({ key, value }) => ({
        entityName: value.entityName,
        ein: value.entityEin,
        suspendedPassiveLoss: holdings.get(makeK1HoldingFactKey(k1EntityIdOf(key)!))?.carriedLosses
          ?.passive,
      })),
      rentals: values<RentalFactValue>(isRentalFactKey).map((rental) => ({
        description: rental.address?.street ?? "",
        address: rental.address?.street,
        suspendedPassiveLoss: rental.priorYearUnallowedLoss,
        priorYearDepreciation: rental.expenses?.depreciationOrDepletion,
      })),
      businesses: readBusinessFacts(facts).businesses.map(({ value }) => ({
        name: value.name ?? "",
        principalBusiness: value.activity,
        ein: value.ein,
      })),
    },
  };
  return Object.entries(values2024).map(([name, value]) => ({
    id: `mirror-${name}`,
    userId: "mirror",
    taxYear: 2025,
    category: PRIOR_YEAR_RETURN_CATEGORY,
    key: PRIOR_YEAR_RETURN_KEYS[name as keyof typeof values2024],
    value: { returnYear: 2024, ...value },
    sourceNote: "2025 written down as 2024",
    createdAt: "2026-01-01T00:00:00Z",
  }));
}

/*
 * What the filer states for this year beside that return: the facts that the
 * return gives itself (last year's AGI and tax) are left to it.
 */
export function besideLastYear(own: readonly TaxFactRow[], last: TaxFactRow[]): TaxFactRow[] {
  const derived = new Set(resolvePriorYearFacts(last).derived.map(({ key }) => key));
  return own.filter(({ key }) => !key.startsWith("prior_year_return.") && !derived.has(key));
}
