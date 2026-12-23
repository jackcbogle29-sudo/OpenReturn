import type { ExpectedLastYearCheck } from "../family.js";

export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "line.hsa",
      why: "The return of 2024 took off $4,000 that he paid into a health savings account, and this one takes off nothing. The bank's Form 5498-SA comes in May, after the return is due, so no document in hand can show it. Form 8889 is due with it.",
      answer: {
        says: "I am still on the high-deductible plan, on my own. I moved $2,150 over during the year and $1,500 more this January, for 2025.",
        outcome: "new_fact",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "line.wages",
      why: "$83,616 was one salary and $151,060 is two: he got a raise, and she is on the return for the first time.",
    },
    { id: "line.withholding", why: "11% of the wages, after 12%: her part is taxed at less." },
    {
      id: "line.interest",
      why: "$298 after $318. His credit union paid a quarter less, as rates fell, and her bank adds $57.",
    },
    {
      id: "line.student_loan",
      why: "His form is in, and hers is new. The two come to more than the $2,500 that one return can take off.",
    },
    {
      id: "household.state",
      why: "They moved from Bremerton to Tacoma, within Washington.",
    },
  ],
};
