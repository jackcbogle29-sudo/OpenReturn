import type { ExpectedLastYearCheck } from "../family.js";

/* A quiet family: every payer of 2024 has sent its 2025 form, and she gave the rest unasked. */
export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [],
  mustNotAsk: [
    {
      id: "line.pension",
      why: "$43,644 is taxed in both years. The 2025 form says CAPROCK EDUCATORS RET PLAN, and this pension has no yearly increase.",
    },
    {
      id: "line.social_security",
      why: "$8,498 became $14,932: seven payments in 2024, when it began, and twelve in 2025.",
    },
    {
      id: "line.withholding",
      why: "The pension plan took $54 less, by the 2025 tables, and Social Security now takes 7%.",
    },
    {
      id: "line.interest",
      why: "Interest fell from $2,214 to $1,660, or 25%, at the same three accounts: rates came down.",
    },
    {
      id: "form.investment.chalk-hollow-teachers-credit-union",
      why: "Its 2025 form is in, with the same three accounts.",
    },
    {
      id: "form.investment.chalk-hollow-teachers-credit-union.interest_fell",
      why: "A quarter less is what a renewed certificate pays, not a missing account.",
    },
    {
      id: "line.real_estate_tax",
      why: "$5,318 and $5,204: the same house, with no mortgage. It is on neither year's deduction that counts for 2025.",
    },
    {
      id: "line.gifts_cash",
      why: "$125 a Sunday to one church, in both years.",
    },
    {
      id: "line.gifts_property",
      why: "$385 of clothes and books, then $240. She said so.",
    },
    {
      id: "household.home",
      why: "She lives in the same house, paid off for years.",
    },
  ],
  explained: [
    {
      id: "note.deduction_method",
      because:
        "$16,768 of deductions was $218 over the standard deduction for 2024. It rose to $17,750 for 2025, and without the dentist's bill her own deductions are about $13,500.",
    },
  ],
};
