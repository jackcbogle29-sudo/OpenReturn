import type { ExpectedLastYearCheck } from "../family.js";

export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "carry.state_refund",
      why: "The 2024 Form 540 shows a refund of $1,163. Schedule A deducted the whole state tax: $9,906 is under the $10,000 limit, and the deductions beat the standard one by $4,906. So all of the refund is income.",
      answer: {
        says: "It came in April. I never got a form for it, but the state's site has one: $1,163 for 2024. Here it is.",
        outcome: "document_arrives",
      },
    },
    {
      id: "line.gifts_cash",
      why: "The 2024 return deducted $9,600 of gifts and nobody has said a word of 2025. Another $9,600 beside the state tax would beat the standard deduction by about $5,100, and California's by more than $4,000.",
      answer: {
        says: "I stopped the $800 a month after February, to save for a down payment, and gave $550 at Christmas. That is $2,150.",
        outcome: "new_fact",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "form.investment.stonequay-securities",
      why: "Its form is in. It holds dividends and interest and no sale.",
    },
    {
      id: "form.investment.stonequay-securities.dividends_fell",
      why: "Dividends fell 34%, from $1,498 to $989: he sold the fund in November 2024.",
    },
    {
      id: "line.wages",
      why: "One job in both years, with a promotion.",
    },
    {
      id: "line.dividends",
      why: "The fund that paid the most was sold in November 2024.",
    },
    {
      id: "line.interest",
      why: "$238 after $226 on the cash at the broker: he saves for a down payment there, which made up for the lower rate.",
    },
    {
      id: "line.withholding",
      why: "15.7% of the wages in 2024 and 16.3% in 2025. The gain of 2025 has no tax withheld.",
    },
    {
      id: "household.state",
      why: "He lives in the same place in Long Beach.",
    },
  ],
  explained: [
    {
      id: "note.deduction_method",
      because:
        "Itemized for 2024 with $9,600 of gifts, and standard for 2025: the gifts all but stopped and the standard deduction rose to $15,750.",
    },
  ],
};
