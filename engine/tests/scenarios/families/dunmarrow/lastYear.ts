import type { ExpectedLastYearCheck } from "../family.js";

export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "line.se_plan",
      why: "He deducted $24,000 for his SEP-IRA in 2024, and nothing is on file for 2025. A contribution made by the due date of the return still counts for 2025. It lowers the income tax, though not the self-employment tax, and it shrinks the business deduction on Form 8995.",
      answer: {
        says: "I always wait until the books are closed. I will put in $27,500 before April 15, 2026.",
        outcome: "new_fact",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "form.business.dunmarrow-water-permits",
      why: "The same business is on file for 2025, with its receipts and costs.",
    },
    {
      id: "line.se_health",
      why: "$6,900 of premiums in 2024 and $7,349 in 2025: the same plan, a little dearer.",
    },
    {
      id: "line.estimated_tax",
      why: "Four payments of $8,140 are on file, after four of $8,200.",
    },
    {
      id: "line.interest",
      why: "Interest fell from $1,732 to $1,281, or 26%, at one savings account: rates came down.",
    },
    {
      id: "form.investment.juniper-flat-bank",
      why: "Its 2025 form is in.",
    },
    {
      id: "form.investment.juniper-flat-bank.interest_fell",
      why: "A quarter less on the same savings is what the lower rate pays.",
    },
    {
      id: "line.withholding",
      why: "Nobody withholds from a consultant: the line was blank in 2024 too.",
    },
  ],
  explained: [
    {
      id: "note.result",
      because:
        "$266 came back for 2024. He paid no more than last year's tax in advance, on a better year and before any SEP contribution, so a balance is due for 2025.",
    },
  ],
};
