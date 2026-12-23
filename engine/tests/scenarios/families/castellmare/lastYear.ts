import type { ExpectedLastYearCheck } from "../family.js";

/* The 2024 return was printed without the W-2 copies, so it names no employer: the wages line asks. */
export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "line.wages",
      why: "Wages fell from $528,241 to one spouse's $305,682. The other W-2 adds $255,360 of income and the tax withheld on it.",
      answer: {
        says: "Anselm still works at Tarnbrook. The W-2 is in the payroll portal.",
        outcome: "document_arrives",
      },
    },
    {
      id: "line.mortgage_interest",
      why: "Interest fell from $54,636 to $9,157, and only a loan of September 2025 is in. The old lender's form adds $42,991 of deductible interest.",
      answer: {
        says: "We refinanced in September. Cedar Gate put its form in an account that we no longer open.",
        outcome: "document_arrives",
      },
    },
    {
      id: "carry.capital_gains.long_term_loss_carryover",
      why: "Schedule D of 2024 leaves $18,030 of long-term loss for 2025, and the couple said that nothing was carried over. It covers all of the 2025 gains and $3,000 of other income.",
      answer: {
        says: "The return is right. We had forgotten the shares that we sold at a loss: $18,030.",
        outcome: "new_fact",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "carry.state_refund",
      why: "California refunded $3,467 of 2024 tax and no Form 1099-G is in. None of it is income: the $10,000 limit had cut the $60,787 of taxes, and $57,320 would have reached it too.",
    },
    {
      id: "line.withholding",
      why: "About 20% of the wages was withheld in 2024 and on each W-2 of 2025.",
    },
    {
      id: "form.investment.alderstone-national-bank",
      why: "Its form is in. The bank dropped the capitals and the N.A. from its name.",
    },
    {
      id: "form.investment.alderstone-national-bank.interest_fell",
      why: "Interest fell 23% at the same accounts: rates came down in 2025.",
    },
    {
      id: "form.investment.vellacott-brokerage",
      why: 'Its form is in, printed as "VELLACOTT", with a little more in dividends.',
    },
    {
      id: "line.real_estate_tax",
      why: "Both installments are in the $15,380 the couple states, 3% over 2024. Each lender paid one.",
    },
    {
      id: "line.gifts_cash",
      why: "They gave $5,900, a little more than in 2024.",
    },
    {
      id: "line.gifts_property",
      why: "$415 of clothes in 2024, and the couple answered 0 for 2025.",
    },
    {
      id: "household.home",
      why: "They live in the same house and pay a mortgage on it.",
    },
  ],
};
