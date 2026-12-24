import type { ExpectedLastYearCheck } from "../family.js";

export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "household.employee",
      why: "Schedule H of 2024 has $4,485 of tax on the nanny's $29,040. Wages of $2,800 or more to one person at home in 2025 bring the form back, and nothing on the way to this return says that there were none.",
      answer: {
        says: "No. Hattie left in August 2024, when Tobias started kindergarten, and nobody has worked at our house since.",
        outcome: "expected_change",
      },
    },
    {
      /* The same nanny, asked from the other form. One answer settles both. */
      id: "form.childcare.hattie-brindlemoor",
      why: "Form 2441 of 2024 names her. Anything they paid her in 2025 would count as care, and all who were paid must be on the form.",
      answer: {
        says: "Not in 2025. The after-school house has both children now.",
        outcome: "expected_change",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "household.foreign_accounts",
      why: "The account in Bergen is on both returns, and its statement is in.",
    },
    {
      id: "line.wages",
      why: "The two W-2s add up to $354,553, after $330,114: Signe was made a principal, and Corwin had a raise of 3%.",
    },
    {
      id: "line.withholding",
      why: "A larger share of the pay was withheld than in 2024: the $200 a payday for the nanny's taxes still comes out.",
    },
    {
      id: "line.interest",
      why: "$3,979 after $3,667. The bank in Norway paid less in kroner, and a krone is worth more dollars.",
    },
    { id: "line.dividends", why: "$9,413 after $8,806, from the same broker." },
    {
      id: "form.investment.fjellvik-sparebank-asa",
      why: "Its statement is in. No Form 1099-INT will come: a bank in Norway sends none.",
    },
    { id: "form.investment.stonequay-securities", why: "Its form is in." },
    {
      id: "form.childcare.paper-kite-after-school-house",
      why: "Its statement is in: a whole year of 2025, after five months of 2024.",
    },
    { id: "household.dependent.linnea-ashgrove", why: "She is 9, and on both returns." },
    { id: "household.dependent.tobias-ashgrove", why: "He is 6, and on both returns." },
  ],
  explained: [
    {
      id: "note.result",
      because:
        "A balance due in both years. The $4,485 for the nanny is gone from the tax, and so is the credit of $2,342 for the heat pump and the insulation of 2024, which comes once.",
    },
  ],
};
