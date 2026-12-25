import { INVESTMENT_INTEREST_KEYS } from "../../../facts/index.js";
import { k1InvestmentExpenses, k1InvestmentInterest } from "../../../federal/4952/k1Items.js";
import { resolve4952Info } from "../../../federal/4952/resolveInfo.js";
import { sum } from "../../../money.js";
import {
  missingInputs,
  num,
  resolveMustFile,
  type ResolverInputs,
} from "../../../resolverInputs.js";
import { californiaCapitalDifference } from "./dispositions.js";
import type { Form3526FilingInfo } from "./filingInfo.js";
import {
  californiaGrossInvestmentIncome,
  hasOtherInvestmentExpenses,
  k1InvestmentHolds,
  onlyInterestOrDividendIncome,
  portfolioRoyaltyExpenses,
  type Figured,
} from "./income.js";

const FILES_540_KEY = "decisions.scope.must_file_ca_540";

/* Line 1's stated part: California's own amount, else the Form 4952 answer (a K-1's interest files both forms). */
const californiaExpensePaid = (inputs: ResolverInputs) =>
  num(inputs, INVESTMENT_INTEREST_KEYS.caExpensePaid) ??
  num(inputs, INVESTMENT_INTEREST_KEYS.expensePaid);

/*
 * ca-3526-inst-2025::sec::b-who-must-file::b01: an individual who claims a
 * deduction for investment interest expense files form FTB 3526, except when all
 * of these hold: the only investment income was interest or dividends, there are
 * no other deductible expenses connected with it, the expense is not more than
 * the investment income, and there is no disallowed expense from 2024. The
 * exception only waives the filing: the California deduction is still figured
 * on the form, and Schedule CA Part II line 9 takes the difference from the
 * federal deduction (ca-3526-inst-2025::sec::line-10::b01), so the form is
 * completed whenever federal Form 4952 files, even with no California expense
 * (line 9 column B then subtracts the federal deduction). The form goes with
 * Form 540 ("Attach to Form 540, Form 540NR, or Form 541", face-page-1::b01;
 * Form 540NR reads it as a form figured for Form 540 only, 540nr/californiaForms.ts).
 * While an answer the exception or a line needs is missing, the form files and
 * asks for it, as Form 4952 does: an unanswered question is never taken for 0.
 */
function mustFile(inputs: ResolverInputs, income: Figured) {
  const files540 = inputs.decisionByKey.get(FILES_540_KEY) === true;
  const expensePaid = californiaExpensePaid(inputs);
  const caCarryover = num(inputs, INVESTMENT_INTEREST_KEYS.caDisallowedCarryover);
  const investmentExpenses = num(inputs, INVESTMENT_INTEREST_KEYS.investmentExpenses);
  const expense = sum(expensePaid, caCarryover);
  const hasExpense = expense > 0;
  const exception =
    onlyInterestOrDividendIncome(inputs) &&
    !hasOtherInvestmentExpenses(inputs, investmentExpenses) &&
    caCarryover === 0 &&
    income.amount !== undefined &&
    expense <= income.amount;
  const federalFiles = resolve4952Info(inputs).mustFile?.["form-4952"]?.value === true;
  return resolveMustFile(inputs.decisionByKey, {
    explicitKey: "decisions.scope.must_file_3526",
    fallbacks: [
      {
        rule: `fallback: Form 540 files (${files540}) and investment interest expense $${expense} to deduct and the Who Must File exception does not apply (${hasExpense && !exception}), or federal Form 4952 files (${federalFiles})`,
        value: files540 && ((hasExpense && !exception) || federalFiles),
        triggeredByFactKeys: [
          INVESTMENT_INTEREST_KEYS.expensePaid,
          INVESTMENT_INTEREST_KEYS.caExpensePaid,
          INVESTMENT_INTEREST_KEYS.caDisallowedCarryover,
        ],
        triggeredByDecisionKeys: [FILES_540_KEY],
      },
    ],
  });
}

export function resolve3526Info(inputs: ResolverInputs): Form3526FilingInfo {
  const income = californiaGrossInvestmentIncome(inputs);
  const resolution = mustFile(inputs, income);
  const files = resolution.value === true;
  const difference = californiaCapitalDifference(inputs);
  const royaltyExpenses = portfolioRoyaltyExpenses(inputs);
  const caExpensePaid = num(inputs, INVESTMENT_INTEREST_KEYS.caExpensePaid);
  const holds = k1InvestmentHolds(inputs);
  const interest = caExpensePaid === undefined ? holds.interest : undefined;
  const k1Waits = [
    ...(interest?.waitsOn ?? []),
    ...(holds.trading?.waitsOn ?? []),
    ...(caExpensePaid === undefined ? k1InvestmentInterest(inputs).waitsOn : []),
    ...k1InvestmentExpenses(inputs).waitsOn,
  ];
  /*
   * Lines 1, 2 and 5 are the taxpayer's answers; 0 is an answer. The California
   * carryover is its own answer (last year's FTB 3526 line 7). Lines 1 and 4a to 5
   * also wait on a K-1, a royalty or a carryover answer they read.
   */
  const asked = [
    ...missingInputs({
      [INVESTMENT_INTEREST_KEYS.expensePaid]: num(inputs, INVESTMENT_INTEREST_KEYS.expensePaid),
      [INVESTMENT_INTEREST_KEYS.caDisallowedCarryover]: num(
        inputs,
        INVESTMENT_INTEREST_KEYS.caDisallowedCarryover,
      ),
      [INVESTMENT_INTEREST_KEYS.investmentExpenses]: num(
        inputs,
        INVESTMENT_INTEREST_KEYS.investmentExpenses,
      ),
    }),
    ...income.waitsOn,
    ...difference.waitsOn,
    ...royaltyExpenses.waitsOn,
    ...k1Waits,
  ];
  return {
    mustFile: { "form-3526": resolution },
    missingInputs: { "form-3526": files ? [...new Set(asked)] : [] },
    caInvestmentInterestPaid: caExpensePaid,
    caK1InterestHold: interest,
    caK1TradingHold: holds.trading,
    caDisallowedInterestCarryover: num(inputs, INVESTMENT_INTEREST_KEYS.caDisallowedCarryover),
    caGrossInvestmentIncome: income.amount,
    caGrossInvestmentIncomeGap: income.gap,
    caCapitalDifference: difference,
    /* The California election is optional: absent, the federal election stands (line 4e). */
    caElectedNetCapitalGain: num(inputs, INVESTMENT_INTEREST_KEYS.caElectedNetCapitalGain),
    caRoyaltyExpenses: royaltyExpenses.amount,
    caRoyaltyExpensesGap: royaltyExpenses.gap,
  };
}
