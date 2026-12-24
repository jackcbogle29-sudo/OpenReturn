import type { ExpectedLastYearCheck } from "../family.js";

export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "form.rental.731-juneberry-lane",
      why: "The house was rented in 2024, and nobody has said a word of it for 2025. If it was sold, the gain is taxed, a part of it at up to 25%, and the $10,486 of losses held back on it comes out.",
      answer: {
        says: "We sold it in August. It had stood empty since the end of June, up for rent or for sale. The title company's papers and its Form 1099-S are in Leonie's desk, with the bills of the paint and the plumber.",
        outcome: "document_arrives",
      },
    },
    {
      id: "carry.passive_loss.rental.2216-and-2218-sandplum-trace",
      why: "They said that no loss of the duplex is carried in, and the 2024 return held back $8,127. The gain of the sale lets it out, and a 0 would lose it for good.",
      answer: {
        says: "We thought none counted, because we could never use it. $8,127 is right.",
        outcome: "new_fact",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "line.wages",
      why: "$190,154 after $184,573: a raise for each, and both W-2s are in.",
    },
    {
      id: "line.withholding",
      why: "13% of the wages after 12%: Garrick asked for $60 more each payday.",
    },
    {
      id: "line.interest",
      why: "It rose from $203 to $2,551. First Prairie Bank pays the same small rate as ever, and a new account at Alderstone National Bank has its form. It holds the money of the sale.",
    },
    {
      id: "form.rental.2216-and-2218-sandplum-trace",
      why: "The duplex is in: the same street, and a rent for all of 2025.",
    },
    {
      id: "carry.depreciation.rental.2216-and-2218-sandplum-trace",
      why: "Its depreciation goes on: the same $5,793 for the building, and more for what they bought in 2025.",
    },
    { id: "household.dependent.petra-rosingdale", why: "She is 15, and on both returns." },
  ],
  explained: [
    {
      id: "note.deduction_method",
      because:
        "They itemize for the first time. The limit on state and local taxes rose from $10,000 to $40,000, so all of their $14,577 counts, with $13,465 of mortgage interest and $4,645 of gifts.",
    },
    {
      id: "note.result",
      because:
        "The tax rises with the gain of the sale, and Garrick's extra withholding and the payment of September meet it.",
    },
  ],
};
