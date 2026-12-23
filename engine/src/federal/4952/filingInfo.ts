import type { BaseFilingInfo } from "../../filingInfo.js";
import type { Form8814FilingInfo } from "../8814/filingInfo.js";
import type { ScheduleBFilingInfo } from "../schedule-b/filingInfo.js";
import type { K1InvestmentInterest } from "./k1Items.js";
import type { DispositionsInfo } from "./lines.js";
import type { Figured } from "./otherIncome.js";

/*
 * Line 4a also reads Form 8814's totals and Schedule B's payer lists (whether
 * Form 1040 lines 2b and 3b have a source); lines 4d and 4e the forms that
 * send Schedule D lines 4 and 11.
 */
export interface Form4952FilingInfo
  extends
    BaseFilingInfo,
    Pick<Form8814FilingInfo, "form8814Totals">,
    Pick<
      ScheduleBFilingInfo,
      "interestPayers" | "dividendPayers" | "passThroughInterest" | "passThroughDividends"
    >,
    DispositionsInfo {
  /** Line 1, the taxpayer's own; k1InvestmentInterest is the K-1s' part. */
  investmentInterestPaid?: number;
  /** Line 1 from the K-1s, and the trading funds whose part of line 8 goes on Schedule E (k1Items.ts, onScheduleE.ts). */
  k1InvestmentInterest?: K1InvestmentInterest;
  /** Who Must File's exception: the interest is deducted on Schedule A line 9 without the form. */
  noFormException?: boolean;
  /** Line 2: last year's Form 4952 line 7. */
  disallowedInterestCarryover?: number;
  /** The part of line 2 that is a trading fund's interest; asked only with such a fund on the return. */
  tradingFundInterestCarryover?: number;
  /** Line 4g: the amount of qualified dividends and net capital gain elected as investment income. */
  electedQualifiedDividendsAndGain?: number;
  /** Line 5, the taxpayer's own. */
  investmentExpenses?: number;
  /** Line 5: the K-1s' investment expenses that the return may deduct (k1Items.ts). */
  k1InvestmentExpenses?: Figured;
  /** Line 4d: the gains of the funds that trade, on Schedule E (k1Items.ts). */
  k1TradingGains?: Figured;
  /** Line 4a: portfolio royalties and the K-1s' other investment income (otherIncome.ts). */
  form4952OtherIncome?: Figured;
  /** Line 5: the Schedule E expenses of the portfolio royalties (otherIncome.ts). */
  form4952RoyaltyExpenses?: Figured;
}
