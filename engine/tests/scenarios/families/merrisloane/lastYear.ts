import type { ExpectedLastYearCheck } from "../family.js";

/*
 * One question. The firm's name stands on the W-2 that is in, on Schedule B and on the K-1 that is
 * not, so the W-2 must not pass for the K-1.
 */
export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "form.k1.orielthorpe-stage-rigging",
      why: "The firm gave $413,809 of business income in 2024, and only Lucan's W-2 from it is in. Without its Schedule K-1 most of the couple's income, the business deduction and the basis on Form 7203 are missing, and California's credit for the tax the firm paid has no income beside it.",
      answer: {
        says: "Our accountant extended the firm's return. The K-1 comes in September, with the California page.",
        outcome: "document_arrives",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "line.wages",
      why: "Both W-2s are in and add up to $222,401, 5% over 2024.",
    },
    {
      id: "line.withholding",
      why: "A little under 10% of the wages was withheld in both years. The estimated payments cover the firm's income.",
    },
    {
      id: "form.investment.orielthorpe-stage-rigging",
      why: "Schedule B listed $1,502 of interest from the firm's K-1. It is no bank: the question about the K-1 covers it.",
    },
    {
      id: "form.investment.copperline-savings-bank",
      why: "Its form is in.",
    },
    {
      id: "form.investment.copperline-savings-bank.interest_fell",
      why: "Interest fell 28% at the same account: in 2024 the money from the shares had waited there from May until the roof and the kitchen were paid.",
    },
    {
      id: "form.investment.stonequay-securities",
      why: "The broker's form is in, with the same two kinds of income.",
    },
    {
      id: "form.investment.stonequay-securities.dividends_fell",
      why: "Dividends fell 10%: the two railroad and harbor holdings, sold in May 2024, had paid a first quarter.",
    },
    {
      id: "line.dividends",
      why: "$15,205 became $13,718 after shares were sold in 2024.",
    },
    {
      id: "line.estimated_tax",
      why: "Four payments of $27,500 are on file for 2025, and the $560 left over from 2024. They paid $30,500 a quarter in 2024 because of the shares they sold.",
    },
    {
      id: "line.mortgage_interest",
      why: "The same loan, a year older: $16,216 became $15,801.",
    },
    {
      id: "line.real_estate_tax",
      why: "2% more on the same house.",
    },
    {
      id: "line.gifts_cash",
      why: "They gave $6,250 themselves in 2025 and $5,800 in 2024. The other $2,100 of the 2024 line came with the firm's K-1, as $2,400 will this year.",
    },
    {
      id: "carry.state_refund",
      why: "California refunded $223 of 2024 tax. The $10,000 limit had cut the $32,370 of taxes on Schedule A, so none of the refund is income.",
    },
    {
      id: "household.home",
      why: "They live in the same house and pay a mortgage on it.",
    },
  ],
};
