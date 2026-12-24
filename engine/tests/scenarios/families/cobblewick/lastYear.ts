import type { ExpectedLastYearCheck } from "../family.js";

export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "line.hsa",
      why: "They deducted $1,800 of their own money in 2024, and nothing in the 2025 papers names the account: the employer puts nothing in, so no W-2 shows it. $1,500 comes off the income. The question also brings the Form 1099-SA, whose $1,912 is taxed with 20% on top unless Form 8889 says that it paid a doctor.",
      answer: {
        says: "Yes, we moved $1,500 from checking in October. The account also paid for Ezra's wrist in June. The bank only posts its form online: I will download it.",
        outcome: "new_fact",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "line.wages",
      why: "The two W-2s add up to $95,801, after $92,216: Amos had a raise of 6% and more overtime, which made up for four weeks with no work, and Wren worked more hours.",
    },
    {
      id: "line.withholding",
      why: "$2,336 was withheld, after $1,779: a little more, on a little more pay.",
    },
    { id: "line.interest", why: "$41 of interest, after $38." },
    {
      id: "form.investment.larkspindle-credit-union",
      why: "Its form is in. The 2024 return names no bank: the interest was far under $1,500.",
    },
    { id: "household.dependent.ramona-teagrove", why: "She is 15, and on both returns." },
    { id: "household.dependent.ezra-cobblewick", why: "He is 11, and on both returns." },
    { id: "household.dependent.mabel-cobblewick", why: "She is 6, and on both returns." },
  ],
  explained: [
    {
      id: "note.result",
      because:
        "The refund grows several times over, and nothing is wrong. The tips, a third of the overtime pay and the car loan's interest come off the income for the first time, so the tax falls under the children's credit, and part of the credit left over is paid out.",
    },
  ],
};
