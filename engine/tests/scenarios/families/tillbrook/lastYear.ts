import type { ExpectedLastYearCheck } from "../family.js";

/* A quiet family. Both W-2s and the one Form 1099-INT are in, so nothing is worth a question. */
export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [],
  mustNotAsk: [
    {
      id: "line.wages",
      why: "The two W-2s add up to $64,008, a 3% raise from $62,140. The job changed and no W-2 is missing.",
    },
    {
      id: "line.withholding",
      why: "9% of the wages was withheld in both years.",
    },
    {
      id: "line.interest",
      why: "Interest fell from $625 to $459: rates came down in 2025, and a second account that paid $12.16 in 2024 was closed on January 3.",
    },
    {
      id: "form.investment.tallowfield-federal-credit-union",
      why: "Its 2025 form is in, 25% lower at the same account.",
    },
    {
      id: "form.investment.mossgate-credit-union",
      why: "The account closed before it paid interest in 2025. A payer of less than $10 sends no form anyway.",
    },
    {
      id: "household.state",
      why: "The move from Fresno to Sacramento stayed in California: a full-year resident in both years.",
    },
  ],
};
