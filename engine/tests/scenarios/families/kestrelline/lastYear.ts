import type { ExpectedLastYearCheck } from "../family.js";

export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "line.hsa",
      why: "The return of 2024 took off $4,000 that he paid into a health savings account, and this one takes off nothing. The wedding looks like the reason, since his W-2 shows less for the boatyard's plan and hers a dearer one: from October hers covers them both. But what he paid in for the nine months before still counts. The bank's Form 5498-SA comes in May, after the return is due, so no document in hand can show it. Form 8889 is due with it.",
      answer: {
        says: "Only for nine months. Maren's plan covers us both since October 1, and it is an ordinary one, so I stopped the $250 a month after September. This January I added $975 for 2025, the rest of what nine months allow.",
        outcome: "new_fact",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "line.wages",
      why: "$83,616 was one salary and $151,018 is two: he got a raise, and she is on the return for the first time.",
    },
    { id: "line.withholding", why: "11% of the wages, after 12%: her part is taxed at less." },
    {
      id: "line.interest",
      why: "$298 after $379. His credit union's welcome rate ended with 2024, so it paid a third less, and her bank adds $57.",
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
