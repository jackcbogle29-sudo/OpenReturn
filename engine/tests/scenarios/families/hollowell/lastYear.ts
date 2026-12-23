import type { ExpectedLastYearCheck } from "../family.js";

export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "form.investment.first-prairie-bank",
      why: "It paid $2,069 of interest in 2024. The IRS gets a copy of its form, so interest left off comes back as a bill.",
      answer: {
        says: "We still bank there. The letter went to Imani's e-mail, and I will upload it.",
        outcome: "document_arrives",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "line.wages",
      why: "The wages rose from $294,275 to $414,643: Wade was promoted, and 1,000 more shares vested in August. Both W-2s are in, and a rise is on a document.",
    },
    {
      id: "line.withholding",
      why: "A larger share of the wages was withheld than in 2024.",
    },
    {
      id: "line.interest",
      why: "Only $169 of the $2,281 is in, and the missing bank is the whole reason. It has its own question. With its letter the interest is 19% lower, as rates were.",
    },
    {
      id: "form.investment.harrowick-brokerage-services",
      why: "Its form is in. The dividends rose, and the $212 of interest on cash fell by 20%.",
    },
    { id: "line.dividends", why: "They rose from $4,612 to $5,968, all from one broker." },
    {
      id: "line.mortgage_interest",
      why: "$24,998 after $25,433: the same loan, a year further into its 30 years.",
    },
    { id: "line.real_estate_tax", why: "The county's bill rose from $10,946 to $11,262." },
    { id: "line.gifts_cash", why: "They gave $4,725, after $4,150." },
    { id: "line.gifts_property", why: "They gave clothes worth $415, after $380." },
    { id: "household.dependent.tess-hollowell", why: "She is 11, and on both returns." },
    { id: "household.dependent.jonah-hollowell", why: "He is 7, and on both returns." },
  ],
  explained: [
    {
      id: "note.result",
      because:
        "A refund of $36 becomes a balance due. The vested shares pushed the income over $400,000, which takes a part of the child credit, and Larkmoor withholds 22% on shares taxed at 24%.",
    },
  ],
};
