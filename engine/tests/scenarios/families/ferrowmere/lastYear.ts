import type { ExpectedLastYearCheck } from "../family.js";

export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "household.state",
      why: "The return of 2024 has a home in Austin, and this one counts him as a resident of California for all of 2025. California taxes what he earned from the day he moved, and with it Form 540NR takes the place of Form 540.",
      answer: {
        says: "I moved on June 14. My company sent me from the Austin office to San Jose.",
        outcome: "new_fact",
      },
    },
    {
      id: "line.dividends",
      why: "The return of 2024 had $1,211 of dividends and two sales, and nothing of a broker is in for 2025. It names no payer, because dividends of $1,500 or less need no Schedule B.",
      answer: {
        says: "Stonequay always sends it late, in the second half of February. I sold shares twice, and some of the fund for the deposit in San Jose.",
        outcome: "document_arrives",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "household.home",
      why: "The home of 2024 is gone, and its sale of July 18 is on file.",
    },
    {
      id: "line.mortgage_interest",
      why: "$4,333 after $7,007. The loan was paid off when he sold the condo.",
    },
    {
      id: "line.real_estate_tax",
      why: "$2,871 after $5,212: his share of the bill up to the day of the sale.",
    },
    {
      id: "line.wages",
      why: "They rose from $139,562 to $165,766, with a raise for the move and shares that are worth more. One W-2 holds both states.",
    },
    { id: "line.withholding", why: "17% of the wages, after 16%." },
    {
      id: "line.interest",
      why: "First Prairie Bank fell from $96 to $61 as he drew the money for the move, and an account at a new bank holds what the condo left.",
    },
    { id: "line.gifts_cash", why: "He gave $7,200, after $6,800." },
    {
      id: "carry.state_refund",
      why: "Texas has no income tax, so there was no refund of one.",
    },
  ],
};
