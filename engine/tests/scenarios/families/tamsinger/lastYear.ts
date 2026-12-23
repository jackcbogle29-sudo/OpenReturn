import type { ExpectedLastYearCheck } from "../family.js";

export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "carry.nol.carryovers",
      why: "The 2024 return carries $62,751 of the restaurant's loss into 2025. With 0 on this one, a deduction of up to 80% of the taxable income is lost, and the rest of the loss is forgotten.",
      answer: {
        says: "I thought that last year used it up, because I paid no tax. The worksheet behind the 2024 return does say $62,751, so use it.",
        outcome: "new_fact",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "line.interest",
      why: "$21,687 after $25,693: the buyer of the land owes less each month ($18,486 of interest after $21,369), rates fell, and his broker holds less cash.",
    },
    { id: "form.investment.juniper-flat-bank", why: "Its form is in, 18% lower." },
    {
      id: "form.investment.vellacott",
      why: "Its forms are in. The interest fell from $1,905 to $1,215 with the cash in the account.",
    },
    { id: "line.other_income", why: "Slot wins. Every form of the casino is in." },
  ],
};
