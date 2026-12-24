import type { ExpectedLastYearCheck } from "../family.js";

export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "form.rental.1180-gourd-windmill-road",
      why: "The pasture gave $5,760 of rent in 2024, and nothing on file says that it was sold. The rent is income that no form reports to the IRS or to them.",
      answer: {
        says: "We still own it. Our neighbor pays Loretta by check each January: $5,920 in 2025. Tax, insurance and a stock tank float came to $1,304.68.",
        outcome: "new_fact",
      },
    },
    {
      id: "form.rental.hackberry-flat-cook-sand",
      why: "The interest paid $2,579 in 2024, and there is no Form 1099-MISC from its operator. An interest in a waterflood does not end by itself.",
      answer: {
        says: "Dunmere always sends it late. Here it is, with the December check stub.",
        outcome: "document_arrives",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "form.rental.mockernut-17-20-1h-and-2h",
      why: "Its form is in, 32% lower: the wells made 26% less oil, and a barrel brought $66.18 after $76.41.",
    },
    {
      id: "form.rental.tullis-draw-lease",
      why: "Its form is in, 18% lower: old wells lose 7% a year, and the price did the rest.",
    },
    {
      id: "line.rent",
      why: "Schedule 1 line 5 falls from $54,091 to $34,875 before the answers (17,194 + 15,028 + 2,653). The two missing properties have their own questions, and price and decline explain the rest.",
    },
    { id: "line.wages", why: "Her pay rose 3.2%, and she puts more of it in the plan." },
    { id: "line.pension", why: "The same $3,140 a month." },
    {
      id: "line.interest",
      why: "$902 after $1,052: the insulation of October 2024 was paid out of that account.",
    },
    {
      id: "line.estimated_tax",
      why: "Four payments of $2,000 after four of $2,500: cut with the royalties.",
    },
    {
      id: "line.withholding",
      why: "The same share of the wages and the pension, and the casino's 24%.",
    },
  ],
};
