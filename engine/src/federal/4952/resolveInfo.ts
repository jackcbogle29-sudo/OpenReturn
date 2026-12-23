import {
  INVESTMENT_INTEREST_KEYS,
  isDividendFactKey,
  isInterestFactKey,
  readInstallmentSaleFacts,
} from "../../facts/index.js";
import { sum } from "../../money.js";
import {
  missingInputs,
  num,
  resolveMustFile,
  sumInvestmentBox,
  type ResolverInputs,
} from "../../resolverInputs.js";
import { largestSavingsBondExclusion, savingsBondExclusionScope } from "../8815/resolveInfo.js";
import { k1KeysWithRoute } from "../passThrough/receipts.js";
import type { Form4952FilingInfo } from "./filingInfo.js";
import {
  hasK1InvestmentExpenses,
  hasK1InvestmentInterest,
  k1InvestmentExpenses,
  k1InvestmentInterest,
  k1TradingGains,
  type K1InvestmentInterest,
} from "./k1Items.js";
import { waitsForInvestmentAnswer } from "./lines.js";
import { otherInvestmentIncome, royaltyInvestmentExpenses, type Figured } from "./otherIncome.js";

/* Lines 4d–4f: the installment sales of a timeshare or lot (code 1) with no answer whether it was held for investment. */
const installmentSalesToAsk = (inputs: ResolverInputs): string[] =>
  readInstallmentSaleFacts(inputs.facts)
    .sales.filter((sale) => waitsForInvestmentAnswer(sale.value))
    .map((sale) => sale.key);

type Answers = Record<keyof typeof INVESTMENT_INTEREST_KEYS, number | undefined>;

/* Last year's disallowed interest, and a fund that trades: how much of it came from one (onScheduleE.ts). */
const asksTradingFundCarryover = (
  { disallowedCarryover }: Partial<Answers>,
  { tradingFunds }: K1InvestmentInterest,
): boolean => (disallowedCarryover ?? 0) > 0 && tradingFunds.length > 0;

/*
 * Every line the taxpayer states, each code 1 sale's answer for lines 4d–4f,
 * and what lines 1, 4a and 5 wait on (a royalty's activity answer, a K-1).
 */
const answersToAsk = (
  inputs: ResolverInputs,
  answers: Partial<Answers>,
  k1Interest: K1InvestmentInterest,
  figured: Figured[],
): string[] => [
  ...missingInputs({
    [INVESTMENT_INTEREST_KEYS.expensePaid]: answers.expensePaid,
    [INVESTMENT_INTEREST_KEYS.disallowedCarryover]: answers.disallowedCarryover,
    [INVESTMENT_INTEREST_KEYS.electedQualifiedDividendsAndGain]:
      answers.electedQualifiedDividendsAndGain,
    [INVESTMENT_INTEREST_KEYS.investmentExpenses]: answers.investmentExpenses,
  }),
  ...(asksTradingFundCarryover(answers, k1Interest)
    ? missingInputs({
        [INVESTMENT_INTEREST_KEYS.tradingFundDisallowedCarryover]:
          answers.tradingFundDisallowedCarryover,
      })
    : []),
  ...installmentSalesToAsk(inputs),
  ...figured.flatMap((each) => each.waitsOn),
];

/*
 * irs-4952-form-2025::sec::who-must-file::b01: an individual files Form 4952 to
 * deduct investment interest expense, except when interest and ordinary
 * dividends less qualified dividends exceed the expense, there are no other
 * investment expenses, and there is no carryover from last year (the IRS
 * exception does not ask for interest or dividends only; California's does). With no expense and no carryover there is nothing
 * to deduct. Interest that Form 8815 excludes is not income (26 U.S.C. 135(a)):
 * the test leaves out the most the exclusion can be (Form 8815 line 6), because
 * the exclusion itself needs modified AGI, which a resolver cannot see. Filing
 * when the exception holds changes no amount (line 8 is then all of line 3). The exception needs both answers: while one is missing, the form
 * files and asks for it, so the engine never takes an unanswered question for 0.
 * A K-1's investment interest or expenses always file the form: its lines ask
 * what the K-1 leaves open. A royalty's expenses, a K-1's too, are investment
 * expenses (line 5), so the exception needs that there are none.
 */
export function resolve4952Info(inputs: ResolverInputs): Form4952FilingInfo {
  const answers = {
    expensePaid: num(inputs, INVESTMENT_INTEREST_KEYS.expensePaid),
    disallowedCarryover: num(inputs, INVESTMENT_INTEREST_KEYS.disallowedCarryover),
    electedQualifiedDividendsAndGain: num(
      inputs,
      INVESTMENT_INTEREST_KEYS.electedQualifiedDividendsAndGain,
    ),
    investmentExpenses: num(inputs, INVESTMENT_INTEREST_KEYS.investmentExpenses),
    tradingFundDisallowedCarryover: num(
      inputs,
      INVESTMENT_INTEREST_KEYS.tradingFundDisallowedCarryover,
    ),
  };
  /* Interest as 1040 line 2b counts it: 1099-INT box 1 plus box 3 (Treasury and savings bonds). */
  const interest = sum(
    sumInvestmentBox(inputs, "box1", isInterestFactKey),
    sumInvestmentBox(inputs, "box3", isInterestFactKey),
    -largestSavingsBondExclusion(savingsBondExclusionScope(inputs)),
  );
  const ordinaryDividends = sumInvestmentBox(inputs, "box1a", isDividendFactKey);
  const qualifiedDividends = sumInvestmentBox(inputs, "box1b", isDividendFactKey);
  const expense = sum(answers.expensePaid, answers.disallowedCarryover);
  const k1HasInterest = hasK1InvestmentInterest(inputs);
  const hasExpense = expense > 0 || k1HasInterest;
  const royaltyExpenses = royaltyInvestmentExpenses(inputs);
  const exception =
    !k1HasInterest &&
    !hasK1InvestmentExpenses(inputs) &&
    answers.investmentExpenses === 0 &&
    royaltyExpenses.amount === 0 &&
    answers.disallowedCarryover === 0 &&
    sum(interest, ordinaryDividends, -qualifiedDividends) > expense;
  const resolution = resolveMustFile(inputs.decisionByKey, {
    explicitKey: "decisions.scope.must_file_4952",
    fallbacks: [
      {
        rule: `fallback: investment interest expense $${expense}${k1HasInterest ? " and a K-1's" : ""} to deduct (${hasExpense}) and the Who Must File exception does not apply (${!exception})`,
        value: hasExpense && !exception,
        triggeredByFactKeys: [
          INVESTMENT_INTEREST_KEYS.expensePaid,
          INVESTMENT_INTEREST_KEYS.disallowedCarryover,
          ...k1KeysWithRoute(inputs, "form_4952_line_1"),
        ],
      },
    ],
  });
  const files = resolution.value === true;
  const otherIncome = otherInvestmentIncome(inputs);
  const k1Interest = k1InvestmentInterest(inputs);
  const k1Expenses = k1InvestmentExpenses(inputs);
  const tradingGains = k1TradingGains(inputs);
  const figured = [k1Interest, otherIncome, tradingGains, royaltyExpenses, k1Expenses];
  return {
    mustFile: { "form-4952": resolution },
    /* Every line the taxpayer states is asked while the form files; 0 is an answer. */
    missingInputs: {
      "form-4952": files ? [...new Set(answersToAsk(inputs, answers, k1Interest, figured))] : [],
    },
    investmentInterestPaid: answers.expensePaid,
    k1InvestmentInterest: k1Interest,
    noFormException: hasExpense && exception,
    disallowedInterestCarryover: answers.disallowedCarryover,
    tradingFundInterestCarryover: answers.tradingFundDisallowedCarryover,
    electedQualifiedDividendsAndGain: answers.electedQualifiedDividendsAndGain,
    investmentExpenses: answers.investmentExpenses,
    k1InvestmentExpenses: k1Expenses,
    k1TradingGains: tradingGains,
    form4952OtherIncome: otherIncome,
    form4952RoyaltyExpenses: royaltyExpenses,
  };
}
