import type { ExpectedLastYearCheck } from "../family.js";

export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "carry.ira_basis.taxpayer",
      why: "Line 14 of the 2024 Form 8606 carries $13,500 that was taxed already, and she told the app $0. With nothing there, the whole $25,000 that she converted is income.",
      answer: {
        says: "I thought that was about the rollover from my old job, which was never taxed. The $6,500 for 2023 and $7,000 for 2024 I paid in from my own savings and never deducted. Please use $13,500.",
        outcome: "new_fact",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "form.wages.halvergate-logistics",
      why: "Its W-2 is in, under the firm's full name, with a raise and a larger bonus.",
    },
    {
      id: "form.investment.sandwick-tern-bank",
      why: "Its form is in, however blurred: the photo is hard to read.",
    },
    {
      id: "form.investment.sandwick-tern-bank.interest_fell",
      why: "$1,264 after $1,399: a money market that pays a tenth less.",
    },
    {
      id: "line.interest",
      why: "The form of the joint account has her husband's number, so it never comes to her. She gave her half, $94 after $118.",
    },
    {
      id: "line.ira",
      why: "The conversion is new this year, and its Form 1099-R is in.",
    },
    {
      id: "line.withholding",
      why: "It went up: she owed $3,490 for 2024 and had $250 more taken each payday.",
    },
    {
      id: "line.mortgage_interest",
      why: "Desmond pays the mortgage and deducts it on his own return, in both years.",
    },
    {
      id: "line.real_estate_tax",
      why: "She paid it in both years, $5,871 and then $6,102.",
    },
    {
      id: "line.gifts_cash",
      why: "She gave $1,350 after $1,425.",
    },
  ],
};
