/* What a kind of document is to a family (formTypes.ts holds one entry for each). */

import type {
  DependentCareProviderFactValue,
  DividendFactValue,
  Form1098TFactValue,
  Form1099SFactValue,
  Form8949Box,
  GovernmentPaymentsFactValue,
  HsaDistributionFactValue,
  InterestFactValue,
  IsoExerciseFactValue,
  K1Box,
  MarketplaceCoverageFactValue,
  MiscIncomeFactValue,
  NonemployeeCompensationFactValue,
  PartnershipK1FactValue,
  PaymentTransactionsFactValue,
  RetirementDistributionFactValue,
  SCorporationK1FactValue,
  Section1256StatementFactValue,
  SocialSecurityFactValue,
  TradeFactValue,
  TrustK1FactValue,
  W2Address,
} from "../../../src/facts/index.js";
import { makeForm8949BoxDecisionKey, makeTradeFactKey } from "../../../src/facts/index.js";
import { sum } from "../../../src/money.js";
import type { BankAccountStatement } from "../documents/bankAccountStatement.js";
import type { ConsolidatedValue } from "../documents/consolidated1099.js";
import type { MortgageInterestValue } from "../documents/form1098.js";
import type { Form1098EValue } from "../documents/form1098E.js";
import type { ExchangeValue } from "../documents/form1099Da.js";
import type { PrintedInterest } from "../documents/form1099Int.js";
import type { EducationDistributionValue } from "../documents/form1099Q.js";
import type { PrintedDistribution } from "../documents/form1099R.js";
import type { FormW2GValue } from "../documents/formW2G.js";
import type { DrawLayout } from "../documents/layout.js";
import type { PrintedW2 } from "../documents/printedW2.js";
import type { Issuer } from "./issuers.js";

/* What the family and the issuer already say. The author never types these. */
export type IssuedKey =
  | `${"employer" | "payer" | "lender" | "filer" | "broker" | "issuer"}Name`
  | `${"employer" | "payer" | "lender" | "filer"}Tin`
  | `${"employer" | "filer" | "entity"}Ein`
  | `${"employer" | "filer"}Address`
  | `student${"Name" | "Tin"}`
  | ("entityName" | "employee" | "owner" | "form" | "accountNumber" | "employerStateId")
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
}

export interface FormValues {
  "w-2": PrintedW2;
  "1099-int": PrintedInterest;
  "1099-div": DividendFactValue;
  consolidated: ConsolidatedValue;
  "1099-da": ExchangeValue;
  "1099-b-futures": Section1256StatementFactValue;
  "1099-r": PrintedDistribution;
  "ssa-1099": SocialSecurityFactValue;
  "1099-nec": NonemployeeCompensationFactValue;
  "1099-misc": MiscIncomeFactValue;
  "1099-g": GovernmentPaymentsFactValue;
  "1099-k": PaymentTransactionsFactValue;
  "1099-q": EducationDistributionValue;
  "1099-s": Form1099SFactValue;
  "1099-sa": HsaDistributionFactValue;
  "w-2g": FormW2GValue;
  "1098": MortgageInterestValue;
  "1098-e": Form1098EValue;
  "1098-t": Form1098TFactValue;
  "1095-a": MarketplaceCoverageFactValue;
  "3921": IsoExerciseFactValue;
  "k-1-1065": PartnershipK1FactValue;
  "k-1-1120-s": SCorporationK1FactValue;
  "k-1-1041": TrustK1FactValue;
  "care-statement": DependentCareProviderFactValue;
  /** A foreign bank's statement, in its own currency. For 2024 the author adds the dollars on the return. */
  "foreign-account": BankAccountStatement & { interestInDollars?: number };
}
export type FormType = keyof FormValues;

export type Authored<Form extends FormType> = Omit<FormValues[Form], IssuedKey>;

export type FactDraft = [category: string, key: string, value: unknown];

/* The payers that last year's return lists, as `prior_year_return.recurring_sources` names them. */
export type PayerList =
  "w2Employers" | "interestPayers" | "dividendPayers" | "retirementPayers" | "childcareProviders";

/* Form 1040 lines (and Form 540 line 71) that add up documents, less those the payers give. */
export type DocumentLine =
  "line2a" | "line3a" | "line4b" | "line5b" | "line6a" | "line25d" | "caLine71";

export type OnReturn = Partial<Record<PayerList | DocumentLine, number>>;

export interface FormTypeSpec<Value> {
  title: string;
  /** The first is the default. */
  layouts: Record<string, DrawLayout<Value>>;
  people: (people: People, typed: Omit<Value, IssuedKey>) => Issued<Value>;
  /** `slug` is the app's name for the payer in a fact key. */
  facts: (value: Value, slug: string, people: People) => FactDraft[];
  decisions?: (value: Value) => Record<string, unknown>;
  onReturn?: (value: Value) => OnReturn;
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
export const inCalifornia = (state: string | undefined, amount: number | undefined) =>
  state?.startsWith("CA") ? amount : undefined;

export const interestOnReturn = (value: Partial<InterestFactValue> = {}): OnReturn => ({
  interestPayers: sum(value.box1, value.box3),
  line2a: value.box8,
  line25d: value.box4,
  caLine71: inCalifornia(value.box15, value.box17),
});

export const dividendsOnReturn = (value: Partial<DividendFactValue> = {}): OnReturn => ({
  dividendPayers: value.box1a,
  line2a: value.box12,
  line3a: value.box1b,
  line25d: value.box4,
  caLine71: inCalifornia(value.box14, value.box16),
});

export const distributionOnReturn = (
  value: Omit<RetirementDistributionFactValue, "payerName" | "payerTin">,
): OnReturn => ({
  retirementPayers: value.box1,
  [value.box7IraSepSimple ? "line4b" : "line5b"]: value.box2a ?? value.box1,
  line25d: value.box4,
  caLine71: inCalifornia(value.box15, value.box14),
});

/* Cents are kept: the return rounds a sum, not its parts. */
export const added = (parts: OnReturn[]): OnReturn => {
  const keys = [...new Set(parts.flatMap(Object.keys))] as Array<keyof OnReturn>;
  return Object.fromEntries(keys.map((key) => [key, sum(...parts.map((part) => part[key]))]));
};

/* The interest and dividend boxes of a Schedule K-1. */
export const k1OnReturn = (
  boxes: K1Box[],
  [interest, dividends, qualified]: string[],
): OnReturn => {
  const box = (label: string | undefined) =>
    sum(...boxes.filter((entry) => entry.box === label).map((entry) => entry.amount));
  return {
    interestPayers: box(interest),
    dividendPayers: box(dividends),
    line3a: box(qualified),
  };
};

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
