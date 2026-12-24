/* What a kind of document is to a family (formTypes.ts holds one entry for each). */

import type {
  DependentCareProviderFactValue,
  Form1098TFactValue,
  Form1099SFactValue,
  Form8949Box,
  GovernmentPaymentsFactValue,
  HsaDistributionFactValue,
  IsoExerciseFactValue,
  MarketplaceCoverageFactValue,
  MiscIncomeFactValue,
  NonemployeeCompensationFactValue,
  Section1256StatementFactValue,
  TradeFactValue,
  TrustK1FactValue,
  W2Address,
} from "../../../src/facts/index.js";
import { makeForm8949BoxDecisionKey, makeTradeFactKey } from "../../../src/facts/index.js";
import type { BankAccountStatement } from "../documents/bankAccountStatement.js";
import type { ConsolidatedValue } from "../documents/consolidated1099.js";
import type { MortgageInterestValue } from "../documents/form1098.js";
import type { Form1098EValue } from "../documents/form1098E.js";
import type { ExchangeValue } from "../documents/form1099Da.js";
import type { PrintedDividends } from "../documents/form1099Div.js";
import type { PrintedInterest } from "../documents/form1099Int.js";
import type { PrintedPayments } from "../documents/form1099K.js";
import type { EducationDistributionValue } from "../documents/form1099Q.js";
import type { PrintedDistribution } from "../documents/form1099R.js";
import type { FormW2GValue } from "../documents/formW2G.js";
import type { DrawLayout } from "../documents/layout.js";
import type { PrintedW2 } from "../documents/printedW2.js";
import type { PrintedPartnershipK1 } from "../documents/scheduleK1Form1065.js";
import type { PrintedSCorporationK1 } from "../documents/scheduleK1Form1120S.js";
import type { PrintedK1 } from "../documents/scheduleK1Statement.js";
import type { PrintedBenefits } from "../documents/ssa1099.js";
import type { Issuer } from "./issuers.js";

/* What the family and the issuer already say. The author never types these. */
export type IssuedKey =
  | `${"employer" | "payer" | "lender" | "filer" | "broker" | "issuer"}Name`
  | `${"employer" | "payer" | "lender" | "filer"}Tin`
  | `${"employer" | "filer" | "entity"}Ein`
  | `${"employer" | "filer"}Address`
  | `student${"Name" | "Tin"}`
  | ("entityName" | "employee" | "owner" | "form" | "accountNumber" | "employerStateId")
  | "claimNumber"
  | ("institution" | "name" | "tin" | "phone" | "address" | "recipient" | "recipientSpouse");
export type Issued<Value> = Pick<Value, Extract<keyof Value, IssuedKey>>;

export interface Recipient {
  first: string;
  last: string;
  name: string;
  tin: string;
  address: W2Address;
}

export interface People {
  issuer: Issuer;
  /** The issuer's name as this form prints it. */
  printedName: string;
  recipient: Recipient;
  /** Whose document it is on a joint return. */
  owner?: "taxpayer" | "spouse";
  joint: boolean;
  accountNumber: string;
  /** The SSN of someone else of the family. */
  ssnOf: (who: string) => string;
}

export interface FormValues {
  "w-2": PrintedW2;
  "1099-int": PrintedInterest;
  "1099-div": PrintedDividends;
  consolidated: ConsolidatedValue;
  "1099-da": ExchangeValue;
  "1099-b-futures": Section1256StatementFactValue;
  "1099-r": PrintedDistribution;
  /** A child's benefit is on the record of a parent, whose number is the claim number. */
  "ssa-1099": PrintedBenefits & { onRecordOf?: "taxpayer" | "spouse" };
  "1099-nec": NonemployeeCompensationFactValue;
  "1099-misc": MiscIncomeFactValue;
  "1099-g": GovernmentPaymentsFactValue;
  "1099-k": PrintedPayments;
  "1099-q": EducationDistributionValue;
  "1099-s": Form1099SFactValue;
  "1099-sa": HsaDistributionFactValue;
  "w-2g": FormW2GValue;
  "1098": MortgageInterestValue;
  "1098-e": Form1098EValue;
  "1098-t": Form1098TFactValue;
  "1095-a": MarketplaceCoverageFactValue;
  "3921": IsoExerciseFactValue;
  "k-1-1065": PrintedPartnershipK1;
  "k-1-1120-s": PrintedSCorporationK1;
  "k-1-1041": PrintedK1<TrustK1FactValue>;
  "care-statement": DependentCareProviderFactValue;
  /** A foreign bank's statement, in its own currency. For 2024 the author adds the dollars on the return. */
  "foreign-account": BankAccountStatement & { interestInDollars?: number };
}
export type FormType = keyof FormValues;

export type Authored<Form extends FormType> = Omit<FormValues[Form], IssuedKey>;

export type FactDraft = [category: string, key: string, value: unknown];

export interface FormTypeSpec<Value> {
  title: string;
  /** The first is the default. */
  layouts: Record<string, DrawLayout<Value>>;
  people: (people: People, typed: Omit<Value, IssuedKey>) => Issued<Value>;
  /** `slug` is the app's name for the payer in a fact key. */
  facts: (value: Value, slug: string, people: People) => FactDraft[];
  decisions?: (value: Value) => Record<string, unknown>;
}

/* The app's slug (ingestShared.ts). */
export const slugify = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const cents = (amount: number | undefined): string =>
  String(Math.round((amount ?? 0) * 100));
export const tinSlug = ({ issuer }: People): string => `tin-${slugify(issuer.tin)}`;
export const payer = ({ printedName, issuer }: People) => ({
  payerName: printedName,
  payerTin: issuer.tin,
});
export const account = (people: People) => ({
  ...payer(people),
  accountNumber: people.accountNumber,
});
export const addressOf = ({ street, city, state, zip }: Issuer): W2Address => ({
  line1: street,
  city,
  state,
  zip,
});
export const entity = ({ printedName, issuer }: People) => ({
  entityName: printedName,
  entityEin: issuer.tin,
});

/* A document that gives one fact. */
export const one = (category: string, key: string, value: unknown): FactDraft[] => [
  [category, key, value],
];

/* What ingest-1099-b records for each sale: the trade, and the box the broker put it in. */
export const saleFacts = (
  slug: string,
  sales: Array<{ trade: TradeFactValue }> = [],
): FactDraft[] =>
  sales.map(({ trade }) => ["investment_income", makeTradeFactKey(slug, trade.tradeId), trade]);
export const saleDecisions = (sales: Array<{ trade: TradeFactValue; box: Form8949Box }> = []) => ({
  ...Object.fromEntries(
    sales.map(({ trade, box }) => [makeForm8949BoxDecisionKey(trade.tradeId), box]),
  ),
  ...(sales.length > 0 && { "decisions.scope.has_reportable_sales": true }),
});
