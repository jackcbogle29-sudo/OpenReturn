import type { ExpectedLastYearCheck } from "../family.js";

export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "form.wages.basil-heron-lunch-counter",
      why: "The lunch counter paid $10,400 in 2024. Without its W-2 a third of her pay is not on the return: the federal earned income credit comes out about $1,300 too high, and California's credits and the premium tax credit are wrong as well.",
      answer: {
        says: "Yes, I still do the weekends there. Dolores does the payroll herself and hands the W-2s out next Saturday.",
        outcome: "document_arrives",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "line.wages",
      why: "$21,080 after $27,199 is the W-2 of the lunch counter, which has its own question.",
    },
    {
      id: "form.wages.marrowfield-supply",
      why: "Its W-2 is in, a quarter higher: twelve months of work after ten, and 65 cents more an hour.",
    },
    {
      id: "line.other_income",
      why: "Six weeks of unemployment benefits, $1,788, before she found the job at the store. She worked all of 2025.",
    },
    { id: "line.interest", why: "$10 after $12." },
    { id: "form.investment.tallowfield-federal-credit-union", why: "Its form is in." },
    {
      id: "form.childcare.pebblewick-preschool",
      why: "Its statement is in: $4,250 after $2,860, for more weeks and a higher share of the fee.",
    },
    {
      id: "line.withholding",
      why: "$608 after $624, and 3% of the pay from the store in both years. Nothing was ever withheld at the lunch counter.",
    },
    { id: "household.marketplace", why: "Form 1095-A of the same plan is in, for twelve months." },
    { id: "household.dependent.wren-birchenough", why: "She is 4, and on both returns." },
    {
      id: "carry.state_refund",
      why: "She took the standard deduction in 2024, so California's refund is no income.",
    },
  ],
};
