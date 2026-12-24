/*
 * One entry for each kind of document a family can hold: its layouts, and the
 * facts the app records from it.
 *
 * The facts are those of Cade's readers (cade/src/mastra/tools/ingest), so a
 * family starts where a real upload ends. Two kinds have no reader: Form 1099-S
 * is recorded as the engine's own fact kind, and Form 1099-Q records nothing
 * (what is taxable is the filer's answer).
 */

import {
  K1_CATEGORY,
  makeDependentCareProviderFactKey,
  makeDividendFactKey,
  makeForeignFinancialAssetFactKey,
  makeForm1098TFactKey,
  makeForm1099SFactKey,
  makeGamblingWinningsFactKey,
  makeGovernmentPaymentsFactKey,
  makeHsaDistributionFactKey,
  makeInterestFactKey,
  makeIsoExerciseFactKey,
  makeMarketplaceCoverageFactKey,
  makeMiscIncomeFactKey,
  makeNonemployeeCompensationFactKey,
  makePartnershipK1FactKey,
  makePaymentTransactionsFactKey,
  makeRetirementDistributionFactKey,
  makeSCorporationK1FactKey,
  makeSection1256StatementFactKey,
  makeSocialSecurityFactKey,
  makeStudentLoanInterestFactKey,
  makeTrustK1FactKey,
  makeW2FactKey,
  MORTGAGE_KEYS,
} from "../../../src/facts/index.js";
import { sum } from "../../../src/money.js";
import { bankAccountFacts, bankAccountStatementLayout } from "../documents/bankAccountStatement.js";
import { interestLetter } from "../documents/bankInterestLetter.js";
import { careProviderStatementLayout } from "../documents/careProviderStatement.js";
import { consolidatedColumns } from "../documents/consolidatedColumns.js";
import { consolidatedLedger } from "../documents/consolidatedLedger.js";
import { distributionCustodian } from "../documents/custodianStatement.js";
import { form1095ALayout } from "../documents/form1095A.js";
import { mortgageIrs } from "../documents/form1098.js";
import { form1098ELayout } from "../documents/form1098E.js";
import { form1098TLayout } from "../documents/form1098T.js";
import { form1099BFuturesLayout } from "../documents/form1099BFutures.js";
import { form1099DaExchange } from "../documents/form1099Da.js";
import { form1099DivLayout } from "../documents/form1099Div.js";
import { form1099GLayout, form1099GMailerLayout } from "../documents/form1099G.js";
import { interestIrs } from "../documents/form1099Int.js";
import { form1099KLayout } from "../documents/form1099K.js";
import { form1099MiscLayout } from "../documents/form1099Misc.js";
import { form1099NecLayout } from "../documents/form1099Nec.js";
import { form1099QLayout } from "../documents/form1099Q.js";
import { distributionIrs } from "../documents/form1099R.js";
import { form1099SLayout } from "../documents/form1099S.js";
import { form1099SALayout } from "../documents/form1099SA.js";
import { form3921Layout } from "../documents/form3921.js";
import { w2Irs } from "../documents/formW2.js";
import { w2FourUp } from "../documents/formW2FourUp.js";
import { formW2GLayout } from "../documents/formW2G.js";
import { w2Stacked } from "../documents/formW2Stacked.js";
import { mortgageServicer } from "../documents/mortgageServicerLetter.js";
import { scheduleK1Form1041Layout } from "../documents/scheduleK1Form1041.js";
import { scheduleK1Form1065Layout } from "../documents/scheduleK1Form1065.js";
import { scheduleK1Form1120SLayout } from "../documents/scheduleK1Form1120S.js";
import { scheduleK1SoftwareLayout } from "../documents/scheduleK1Software.js";
import { ssa1099Layout } from "../documents/ssa1099.js";
import {
  account,
  addressOf,
  cents,
  entity,
  one,
  payer,
  saleDecisions,
  saleFacts,
  slugify,
  tinSlug,
  type FormType,
  type FormTypeSpec,
  type FormValues,
} from "./formTypeSpec.js";

export const FORM_TYPES = {
  "w-2": {
    title: "Form W-2",
    layouts: { irs: w2Irs, "four-up": w2FourUp, stacked: w2Stacked },
    people: ({ issuer, printedName, recipient, owner }, { box15, box16 }) => ({
      owner,
      employerName: printedName,
      employerEin: issuer.tin,
      employerAddress: addressOf(issuer),
      /* A state with no income tax gives none. */
      employerStateId: box15 && box16 ? `900-${issuer.tin.slice(-4)}-1` : undefined,
      employee: {
        firstName: recipient.first,
        lastName: recipient.last,
        ssn: recipient.tin,
        address: recipient.address,
      },
    }),
    /* The reader has no field for what else a W-2 can print. */
    facts: (
      { controlNumber, employerStateId, box18, moreStates, corrected, earnings, ...value },
      slug,
    ) => one("wages", makeW2FactKey(slug), value),
  },
  "1099-int": {
    title: "Form 1099-INT",
    layouts: { irs: interestIrs, letter: interestLetter },
    people: payer,
    facts: ({ corrected, accounts, ...value }, slug) =>
      one("investment_income", makeInterestFactKey(slug), value),
  },
  "1099-div": {
    title: "Form 1099-DIV",
    layouts: { irs: form1099DivLayout },
    people: payer,
    facts: ({ box8, ...value }, slug) => one("investment_income", makeDividendFactKey(slug), value),
  },
  consolidated: {
    title: "Consolidated Form 1099",
    layouts: { columns: consolidatedColumns, ledger: consolidatedLedger },
    people: account,
    facts: ({ payerName, payerTin, dividends, interest, sales }, slug) => [
      ...(dividends
        ? one("investment_income", makeDividendFactKey(slug), { payerName, payerTin, ...dividends })
        : []),
      ...(interest
        ? one("investment_income", makeInterestFactKey(slug), { payerName, payerTin, ...interest })
        : []),
      ...saleFacts(slug, sales),
    ],
    decisions: ({ sales }) => saleDecisions(sales),
  },
  "1099-da": {
    title: "Form 1099-DA",
    layouts: { exchange: form1099DaExchange },
    people: account,
    facts: ({ sales }, slug) => saleFacts(slug, sales),
    decisions: ({ sales }) => ({
      ...saleDecisions(sales),
      "decisions.scope.has_digital_assets": true,
    }),
  },
  "1099-b-futures": {
    title: "Form 1099-B (futures)",
    layouts: { irs: form1099BFuturesLayout },
    people: ({ printedName, accountNumber }) => ({ brokerName: printedName, accountNumber }),
    facts: (value, slug) => one("capital_gains", makeSection1256StatementFactKey(slug), value),
  },
  "1099-r": {
    title: "Form 1099-R",
    layouts: { irs: distributionIrs, custodian: distributionCustodian },
    people: (people) => ({ ...payer(people), owner: people.owner }),
    facts: ({ corrected, more = [], ...value }, slug, { owner, accountNumber }) =>
      [
        value,
        ...more.map((other) => ({
          payerName: value.payerName,
          payerTin: value.payerTin,
          owner,
          ...other,
        })),
      ].flatMap((entry) => {
        const id = `${owner === "spouse" ? "spouse-" : ""}code-${entry.box7}-${accountNumber}`;
        return one("retirement", makeRetirementDistributionFactKey(slug, slugify(id)), entry);
      }),
  },
  "ssa-1099": {
    title: "Form SSA-1099",
    layouts: { ssa: ssa1099Layout },
    people: ({ ssnOf }, { onRecordOf }) => ({
      payerName: "Social Security Administration",
      claimNumber: onRecordOf && `${ssnOf(onRecordOf)}C1`,
    }),
    facts: (
      { paidForLastYear, medicarePremiums, onRecordOf, claimNumber, ...value },
      _slug,
      { owner },
    ) =>
      one(
        "retirement",
        makeSocialSecurityFactKey(owner === "spouse" ? "ssa-spouse" : "ssa"),
        value,
      ),
  },
  "1099-nec": {
    title: "Form 1099-NEC",
    layouts: { irs: form1099NecLayout },
    people: account,
    facts: (value, _slug, people) => {
      const key = makeNonemployeeCompensationFactKey(
        tinSlug(people),
        slugify(people.accountNumber),
      );
      return one("self_employment", key, value);
    },
  },
  "1099-misc": {
    title: "Form 1099-MISC",
    layouts: { irs: form1099MiscLayout },
    people: payer,
    facts: (value, slug) => one("other", makeMiscIncomeFactKey(slug), value),
  },
  "1099-g": {
    title: "Form 1099-G",
    layouts: { irs: form1099GLayout, mailer: form1099GMailerLayout },
    people: account,
    facts: (value, _slug, people) => {
      const key = makeGovernmentPaymentsFactKey(tinSlug(people), slugify(people.accountNumber));
      return one("other", key, value);
    },
  },
  "1099-k": {
    title: "Form 1099-K",
    layouts: { irs: form1099KLayout },
    people: ({ printedName, issuer, accountNumber }) => ({
      filerName: printedName,
      filerTin: issuer.tin,
      accountNumber,
    }),
    facts: ({ months, ...value }, _slug, people) => {
      const key = makePaymentTransactionsFactKey(tinSlug(people), slugify(people.accountNumber));
      return one("self_employment", key, value);
    },
  },
  "1099-q": {
    title: "Form 1099-Q",
    layouts: { irs: form1099QLayout },
    people: account,
    facts: () => [],
  },
  "1099-s": {
    title: "Form 1099-S",
    layouts: { irs: form1099SLayout },
    people: ({ printedName, issuer }) => ({ filerName: printedName, filerTin: issuer.tin }),
    facts: (value, slug, { accountNumber }) =>
      one("other", makeForm1099SFactKey(slug, slugify(accountNumber)), value),
  },
  "1099-sa": {
    title: "Form 1099-SA",
    layouts: { irs: form1099SALayout },
    people: (people) => ({ ...payer(people), owner: people.owner }),
    facts: (value, slug, { owner }) => {
      const parts = [
        owner === "spouse" ? "spouse" : "",
        value.box5 === "HSA" ? "" : slugify(value.box5),
        `code-${slugify(value.box3)}`,
      ];
      const id = parts.filter((part) => part !== "").join("-");
      return one("hsa", makeHsaDistributionFactKey(slug, id), value);
    },
  },
  "w-2g": {
    title: "Form W-2G",
    layouts: { irs: formW2GLayout },
    people: payer,
    /* The reader has no field for these boxes. */
    facts: (
      { box5, box6, box8, box10, box11, box12, box16, box17, box18, ...value },
      _slug,
      people,
    ) => {
      const winId = slugify(`${value.box2 ?? "undated"}-${cents(value.box1)}`);
      return one("other", makeGamblingWinningsFactKey(tinSlug(people), winId), value);
    },
  },
  /* The app holds one Form 1098, and asks the filer for the property tax that box 10 may show. */
  "1098": {
    title: "Form 1098",
    layouts: { irs: mortgageIrs, servicer: mortgageServicer },
    people: ({ printedName, issuer }) => ({ lenderName: printedName, lenderTin: issuer.tin }),
    facts: ({ box1, box2, box3, box6 }) => [
      ...one("mortgage", MORTGAGE_KEYS.interestForm1098, sum(box1, box6)),
      ...(box2 ? one("mortgage", MORTGAGE_KEYS.outstandingPrincipalForm1098, box2) : []),
      ...(box3 ? one("mortgage", MORTGAGE_KEYS.originationDateForm1098, box3) : []),
    ],
  },
  "1098-e": {
    title: "Form 1098-E",
    layouts: { irs: form1098ELayout },
    people: ({ printedName, issuer }) => ({ lenderName: printedName, lenderTin: issuer.tin }),
    facts: ({ lenderTin, ...value }, slug, { owner }) => {
      const lender = owner === "spouse" ? `${slug}-spouse` : slug;
      return one("education", makeStudentLoanInterestFactKey(lender), value);
    },
  },
  "1098-t": {
    title: "Form 1098-T",
    layouts: { irs: form1098TLayout },
    people: ({ printedName, issuer, recipient }) => ({
      filerName: printedName,
      filerAddress: addressOf(issuer),
      filerEin: issuer.tin,
      studentName: recipient.name,
      studentTin: `XXX-XX-${recipient.tin.slice(-4)}`,
    }),
    facts: (value, slug, { recipient }) =>
      one("education", makeForm1098TFactKey(slug, slugify(recipient.first)), value),
  },
  "1095-a": {
    title: "Form 1095-A",
    layouts: { irs: form1095ALayout },
    people: ({ printedName, recipient }) => {
      const { line1, line2, city, state, zip } = recipient.address;
      const street = [line1, line2].filter(Boolean).join(" ");
      return {
        issuerName: printedName,
        recipient: { name: recipient.name, ssn: recipient.tin },
        address: { street, city, state, zip },
      };
    },
    facts: (value) => {
      const [marketplace, policy] = [value.marketplaceId, value.policyNumber].map(slugify);
      return one("health_coverage", makeMarketplaceCoverageFactKey(marketplace, policy), value);
    },
  },
  "3921": {
    title: "Form 3921",
    layouts: { irs: form3921Layout },
    people: ({ printedName, issuer }) => ({ employerName: printedName, employerTin: issuer.tin }),
    facts: (value, slug) => {
      const [month, day, year] = value.box2.split("/");
      return one("other", makeIsoExerciseFactKey(slug, `${year}-${month}-${day}`), value);
    },
  },
  "k-1-1065": {
    title: "Schedule K-1 (Form 1065)",
    layouts: { irs: scheduleK1Form1065Layout, software: scheduleK1SoftwareLayout },
    people: (people) => ({ form: "1065", ...entity(people) }),
    /* The reader has no field for what the entity adds, or for item J at the start of the year. */
    facts: ({ supplement, percentsAtStart, ...value }, slug) =>
      one(K1_CATEGORY, makePartnershipK1FactKey(slug), value),
  },
  "k-1-1120-s": {
    title: "Schedule K-1 (Form 1120-S)",
    layouts: { irs: scheduleK1Form1120SLayout },
    people: (people) => ({ form: "1120-S", ...entity(people) }),
    facts: ({ supplement, totalShares, ...value }, slug) =>
      one(K1_CATEGORY, makeSCorporationK1FactKey(slug), value),
  },
  "k-1-1041": {
    title: "Schedule K-1 (Form 1041)",
    layouts: { irs: scheduleK1Form1041Layout },
    people: (people) => ({ form: "1041", ...entity(people) }),
    facts: ({ supplement, ...value }, slug) => one(K1_CATEGORY, makeTrustK1FactKey(slug), value),
  },
  "care-statement": {
    title: "Child care statement",
    layouts: { letter: careProviderStatementLayout },
    people: ({ printedName, issuer }) => ({
      name: printedName,
      address: addressOf(issuer),
      tin: issuer.tin,
      phone: issuer.phone,
    }),
    facts: (value, slug) => {
      const provider = { ...value, taxExempt: value.taxExempt ?? false };
      return one("dependents", makeDependentCareProviderFactKey(slug), provider);
    },
  },
  /* No reader takes one: the app records both facts from what the filer says and shows. */
  "foreign-account": {
    title: "Foreign bank statement",
    layouts: { bank: bankAccountStatementLayout },
    people: ({ printedName, issuer, accountNumber, owner = "taxpayer", joint }) => {
      const { street, city, zip, state } = issuer;
      const country = new Intl.DisplayNames("en", { type: "region" }).of(state) ?? state;
      return {
        institution: { name: printedName, address: { street, city, postalCode: zip, country } },
        accountNumber,
        owner: joint ? "joint_with_spouse" : owner,
      };
    },
    facts: (value, slug) => {
      const { asset, interest } = bankAccountFacts(value);
      const box1 = value.interestInDollars;
      const paid = box1 ? { payerName: interest.payerName, box1 } : interest;
      return [
        ...one("foreign", makeForeignFinancialAssetFactKey(slug), asset),
        ...(paid.box1 ? one("investment_income", makeInterestFactKey(slug), paid) : []),
      ];
    },
    decisions: () => ({ "decisions.scope.has_foreign_financial_account": true }),
  },
} satisfies { [Form in FormType]: FormTypeSpec<FormValues[Form]> };

export type LayoutName<Form extends FormType> = keyof (typeof FORM_TYPES)[Form]["layouts"] & string;

/* The entry of one kind, for code that takes any kind. */
export const formType = (form: FormType) => FORM_TYPES[form] as unknown as FormTypeSpec<object>;
