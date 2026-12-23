import type { ExpectedLastYearCheck } from "../family.js";

/*
 * Two questions. The rest is a test of names: Fund I and Fund II, and a broker and a private fund
 * that are both called Harrowick.
 */
export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "form.k1.thornlake-partners-fund-ii",
      why: "The K-1 that is in is Fund I's, one letter away. Without Fund II's, all of Fund I's profit is taxed: $32,054 of it should be used up by the losses held back for Fund II. Its interest, dividends and new loss are missing too.",
      answer: {
        says: "That one always comes in March, on paper. I will scan it.",
        outcome: "document_arrives",
      },
    },
    {
      id: "line.estimated_tax",
      why: "$56,000 of estimated tax was paid for 2024, and nothing is on file for 2025. Each dollar paid comes off the balance due, and the payments decide whether there is an underpayment penalty.",
      answer: {
        says: "Yes, four payments of $15,500: April 14, June 13, September 15 and January 15. With what my employer withheld, that is more than 110% of the 2024 tax.",
        outcome: "new_fact",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "form.k1.thornlake-partners-fund-i",
      why: "Its 2025 K-1 is in, in capitals and with another ending: THORNLAKE PARTNERS FUND I, L.P.",
    },
    {
      id: "form.k1.harrowick-private-equity-partners",
      why: "The 2024 K-1 was marked final, and its capital account ended at zero.",
    },
    {
      id: "form.investment.harrowick-private-equity-partners",
      why: "Schedule B listed $94 of interest from its final K-1. It is no bank or broker, and not the Harrowick whose Form 1099 is in.",
    },
    {
      id: "form.investment.thornlake-partners-fund-ii",
      why: "Its interest and dividends on Schedule B came from the K-1. The question about the K-1 covers them.",
    },
    {
      id: "form.investment.harrowick",
      why: "The broker's 2025 form is in under its full name, Harrowick Brokerage Services LLC.",
    },
    {
      id: "form.investment.harrowick.interest_fell",
      why: "$5,094 became $4,018: a Treasury note was repaid in April 2024, and the cash pays less.",
    },
    {
      id: "form.investment.alderstone-national-bank",
      why: "A new savings account at a new bank. Its form is in.",
    },
    {
      id: "line.wages",
      why: "Wages rose 10%: a raise, a larger bonus and more shares that vested. The W-2 shows it.",
    },
    {
      id: "line.withholding",
      why: "20% of the wages was withheld in both years.",
    },
    {
      id: "carry.passive_loss.thornlake-partners-fund-i",
      why: "Her answer for 2025 is the $9,212 that the 2024 return held back.",
    },
    {
      id: "carry.passive_loss.thornlake-partners-fund-ii",
      why: "Her answer for 2025 is the $59,635 that the 2024 return held back.",
    },
    {
      id: "line.mortgage_interest",
      why: "The same loan, a year older. The 2024 Schedule A shows $21,602 because only $750,000 of the debt counts, not because less was paid.",
    },
    {
      id: "line.gifts_cash",
      why: "Gifts are stated for 2025, and a little higher.",
    },
  ],
  explained: [
    {
      id: "note.result",
      because:
        "$621 was owed for 2024. Far more is owed for 2025 while no estimated tax is on file, so both amounts belong side by side.",
    },
  ],
};
