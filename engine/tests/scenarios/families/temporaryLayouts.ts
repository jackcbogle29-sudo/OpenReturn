/*
 * TEMPORARY. The value types and layouts that other branches write, under the
 * names they export there. Each layout here is a plain list of the values. When
 * the branches are merged, point the imports in formTypes.ts at the modules
 * named below and delete this file.
 */

import type {
  DividendFactValue,
  Form1098TFactValue,
  Form1099SFactValue,
  Form8949Box,
  GamblingWinningsFactValue,
  GovernmentPaymentsFactValue,
  HsaDistributionFactValue,
  InterestFactValue,
  MarketplaceCoverageFactValue,
  MiscIncomeFactValue,
  NonemployeeCompensationFactValue,
  PartnershipK1FactValue,
  PaymentTransactionsFactValue,
  RetirementDistributionFactValue,
  SCorporationK1FactValue,
  SocialSecurityFactValue,
  StudentLoanInterestFactValue,
  TradeFactValue,
  TrustK1FactValue,
  W2FactValue,
} from "../../../src/facts/index.js";
import { drawText, drawTextRight, fmtMoney } from "../documents/draw.js";
import { drawParty, type DrawLayout } from "../documents/layout.js";
import { leavesOf } from "./values.js";

const PARTY_NAMES = /^(payer|employer|lender|entity)Name$/;
const PARTY_TINS = /^(payer|employer|lender|entity)(Tin|Ein)$/;
const PARTY_PARTS = /^(employerAddress|employee|accountNumber)/;

function plain<Value extends object>(title: string): DrawLayout<Value> {
  return (ctx, value, { recipient, issuer, accountNumber }, taxYear) => {
    const leaves = leavesOf(value);
    const party = (pattern: RegExp) =>
      String(leaves.find(({ path }) => pattern.test(path))?.value ?? "");
    drawText(ctx, `${title}, ${taxYear} (placeholder layout)`, 36, 36, { size: 12, bold: true });
    drawParty(ctx, "issuer", 36, 60, [
      party(PARTY_NAMES),
      issuer.street,
      issuer.cityStateZip,
      issuer.phone,
    ]);
    const issuerTin = party(PARTY_TINS) || (issuer.tin ?? "");
    drawText(ctx, issuerTin, 36, 112, { field: "issuer.tin" });
    drawParty(ctx, "recipient", 320, 60, [
      recipient.name,
      recipient.street,
      recipient.cityStateZip,
    ]);
    drawText(ctx, recipient.tin, 320, 112, { field: "recipient.tin" });
    drawText(ctx, accountNumber ?? "", 320, 126, { field: "accountNumber" });
    leaves
      .filter(
        ({ path }) => ![PARTY_NAMES, PARTY_TINS, PARTY_PARTS].some((party) => party.test(path)),
      )
      .filter(({ value: leaf }) => leaf !== false)
      .forEach(({ path, value: leaf }, index) => {
        const text = typeof leaf === "number" ? fmtMoney(leaf) : leaf === true ? "X" : String(leaf);
        drawText(ctx, path, 36, 150 + index * 12, { size: 8 });
        drawTextRight(ctx, text, 420, 150 + index * 12, { field: path });
      });
  };
}

/* ../documents/printedW2.ts, formW2.ts, formW2FourUp.ts, formW2Stacked.ts */
type WageBox = "box1" | "box3" | "box5" | "box16";
interface W2EarningsLine {
  label: string;
  amount: number;
  boxes: WageBox[];
}
export interface PrintedW2 extends W2FactValue {
  controlNumber?: string;
  employerStateId?: string;
  box18?: number;
  moreStates?: Array<{
    box15: string;
    employerStateId?: string;
    box16?: number;
    box17?: number;
    box18?: number;
    box19?: number;
    box20?: string;
  }>;
  corrected?: boolean;
  earnings?: { grossPay: number; less?: W2EarningsLine[]; plus?: W2EarningsLine[] };
}
export const w2Irs = plain<PrintedW2>("Form W-2");
export const w2FourUp = plain<PrintedW2>("Form W-2");
export const w2Stacked = plain<PrintedW2>("Form W-2");

/* ../documents/form1099Int.ts, bankInterestLetter.ts, form1099R.ts, custodianStatement.ts */
export interface PrintedInterest extends InterestFactValue {
  corrected?: boolean;
  accounts?: Array<{
    accountNumber: string;
    description: string;
    box1?: number;
    box2?: number;
    box3?: number;
    box4?: number;
    box8?: number;
  }>;
}
export const interestIrs = plain<PrintedInterest>("Form 1099-INT");
export const interestLetter = plain<PrintedInterest>("Form 1099-INT");
export interface PrintedDistribution extends RetirementDistributionFactValue {
  corrected?: boolean;
  more?: Array<Omit<RetirementDistributionFactValue, "payerName" | "payerTin" | "owner">>;
}
export const distributionIrs = plain<PrintedDistribution>("Form 1099-R");
export const distributionCustodian = plain<PrintedDistribution>("Form 1099-R");

/* ../documents/form1098.ts, mortgageServicerLetter.ts */
export interface MortgageInterestValue {
  lenderName: string;
  lenderTin: string;
  box1: number;
  box2?: number;
  box3?: string;
  box4?: number;
  box5?: number;
  box6?: number;
  box7SameAddress?: boolean;
  box8PropertyAddress?: string;
  box9?: number;
  box10Other?: string;
  box11?: string;
  corrected?: boolean;
  account?: {
    propertyTax: number;
    escrow: {
      beginning: number;
      deposits: number;
      payments: Array<{
        date: string;
        paidTo: string;
        kind: "property tax" | "insurance" | "mortgage insurance";
        amount: number;
      }>;
      ending: number;
    };
    principal?: { beginning: number; paid: number; ending: number };
  };
}
export const mortgageIrs = plain<MortgageInterestValue>("Form 1098");
export const mortgageServicer = plain<MortgageInterestValue>("Form 1098");

/* ../documents/brokerSales.ts, consolidated1099.ts, consolidatedColumns.ts, consolidatedLedger.ts, form1099Da.ts */
interface BrokerSale<Box extends Form8949Box> {
  trade: Omit<
    TradeFactValue,
    "foreignCurrency" | "basisColumnBlank" | "contingentPaymentDebt" | "adjustmentGap"
  >;
  box: Box;
  marketDiscount?: number;
  washSale?: number;
  stockPlan?: "RSU" | "ESPP";
}
type FormBoxes<Form> = Omit<Form, "payerName" | "payerTin" | "foreignCurrency">;
export interface ConsolidatedValue {
  payerName: string;
  payerTin: string;
  accountNumber: string;
  corrected?: boolean;
  dividends?: FormBoxes<DividendFactValue>;
  dividendForeignCountry?: string;
  interest?: FormBoxes<InterestFactValue>;
  sales?: Array<BrokerSale<"partI.boxA" | "partI.boxB" | "partII.boxD" | "partII.boxE">>;
}
export const consolidatedColumns = plain<ConsolidatedValue>("Consolidated Form 1099");
export const consolidatedLedger = plain<ConsolidatedValue>("Consolidated Form 1099");
type ExchangeBox =
  "partI.boxG" | "partI.boxH" | "partI.boxI" | "partII.boxJ" | "partII.boxK" | "partII.boxL";
export interface ExchangeValue {
  payerName: string;
  payerTin: string;
  accountNumber: string;
  corrected?: boolean;
  sales: Array<Pick<BrokerSale<ExchangeBox>, "trade" | "box"> & { code?: string }>;
}
export const form1099DaExchange = plain<ExchangeValue>("Form 1099-DA");

/* ../documents/form1099Nec.ts, form1099Misc.ts, form1099G.ts, form1098E.ts, form1099Q.ts, formW2G.ts */
export const form1099NecLayout = plain<NonemployeeCompensationFactValue>("Form 1099-NEC");
export const form1099MiscLayout = plain<MiscIncomeFactValue>("Form 1099-MISC");
export const form1099GLayout = plain<GovernmentPaymentsFactValue>("Form 1099-G");
export const form1099GMailerLayout = plain<GovernmentPaymentsFactValue>("Form 1099-G");
export interface Form1098EValue extends StudentLoanInterestFactValue {
  lenderTin?: string;
}
export const form1098ELayout = plain<Form1098EValue>("Form 1098-E");
export interface EducationDistributionValue {
  payerName: string;
  payerTin?: string;
  accountNumber?: string;
  box1: number;
  box2?: number;
  box3?: number;
  box4a?: boolean;
  box4b?: boolean;
  box5a?: boolean;
  box5b?: boolean;
  box5c?: boolean;
  box6?: boolean;
  box7?: string;
}
export const form1099QLayout = plain<EducationDistributionValue>("Form 1099-Q");
export interface FormW2GValue extends GamblingWinningsFactValue {
  box5?: string;
  box6?: string;
  box8?: string;
  box10?: string;
  box11?: string;
  box12?: string;
  box16?: number;
  box17?: number;
  box18?: string;
}
export const formW2GLayout = plain<FormW2GValue>("Form W-2G");

/* ../documents/form1099Div.ts, ssa1099.ts, form1099K.ts, form1099S.ts, form1099SA.ts, form1098T.ts, form1095A.ts */
export const form1099DivLayout = plain<DividendFactValue>("Form 1099-DIV");
export const ssa1099Layout = plain<SocialSecurityFactValue>("Form SSA-1099");
export const form1099KLayout = plain<PaymentTransactionsFactValue>("Form 1099-K");
export const form1099SLayout = plain<Form1099SFactValue>("Form 1099-S");
export const form1099SALayout = plain<HsaDistributionFactValue>("Form 1099-SA");
export const form1098TLayout = plain<Form1098TFactValue>("Form 1098-T");
export const form1095ALayout = plain<MarketplaceCoverageFactValue>("Form 1095-A");

/* ../documents/scheduleK1Form1065.ts, scheduleK1Software.ts, scheduleK1Form1120S.ts, scheduleK1Form1041.ts */
export const scheduleK1Form1065Layout = plain<PartnershipK1FactValue>("Schedule K-1 (Form 1065)");
export const scheduleK1SoftwareLayout = plain<PartnershipK1FactValue>("Schedule K-1 (Form 1065)");
export const scheduleK1Form1120SLayout = plain<SCorporationK1FactValue>(
  "Schedule K-1 (Form 1120-S)",
);
export const scheduleK1Form1041Layout = plain<TrustK1FactValue>("Schedule K-1 (Form 1041)");
