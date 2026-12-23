import type { ExpectedLastYearCheck } from "../family.js";

export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "form.investment.vellacott-brokerage",
      why: "It paid $7,305 of dividends and $1,968 of interest in 2024. A new broker's form starts in late May, so the first months of 2025 are on a form that is not in.",
      answer: {
        says: "Our adviser moved from Vellacott to Stonequay in May 2025, and the account went along. Vellacott has a form for January to May.",
        outcome: "document_arrives",
      },
    },
    {
      id: "form.investment.mossgate-credit-union.interest_fell",
      why: "Two accounts paid $2,905 in 2024, and the one form that is in shows $402. The second account may have a form of its own.",
      answer: {
        says: "Lorna's certificate matured on December 30, 2024. We took the $51,000 out for a new kitchen, and it paid nothing in 2025.",
        outcome: "expected_change",
      },
    },
    {
      id: "line.ira",
      why: "Warren took $18,351 from his IRA in 2024 and nothing shows for 2025. At 74 he must take some each year: either a Form 1099-R with its withholding is missing, or a penalty is due on Form 5329.",
      answer: {
        says: "I took it in December, as every year. The statement from Ashlarton is on their website.",
        outcome: "document_arrives",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "line.pension",
      why: "$50,190.60 in both years: this pension has no yearly increase.",
    },
    {
      id: "line.social_security",
      why: "Both forms are in, 2.5% higher, which was the increase for 2025.",
    },
    {
      id: "line.withholding",
      why: "The share withheld is about the same. The withholding on the IRA is missing with its form.",
    },
    {
      id: "line.interest",
      why: "Less than half of the $6,143 is in. The old broker and the certificate are the reason, and each has its own question.",
    },
    {
      id: "line.dividends",
      why: "$9,757 of the $11,169 is in before the old broker's form, and more than all of it after.",
    },
    {
      id: "form.investment.mossgate-credit-union",
      why: "The form that is in says MOSSGATE CU: the same payer, with less interest.",
    },
    {
      id: "form.investment.alderstone-national-bank",
      why: "Last year's return says ALDERSTONE NATIONAL BANK, N.A. The same account paid 22% less, as rates were.",
    },
    {
      id: "form.investment.harrowick-brokerage",
      why: "Harrowick Brokerage LLC in 2024 and HARROWICK in 2025 are one payer, and its dividends rose.",
    },
    {
      id: "form.investment.stonequay-securities",
      why: "It is new, and its form is in.",
    },
    {
      id: "form.investment.vellacott-brokerage.interest_fell",
      why: "Once its form is in, it shows less than half of 2024's interest, for five months. Stonequay paid the rest of the year.",
    },
    {
      id: "form.investment.vellacott-brokerage.dividends_fell",
      why: "Five months again. With Stonequay the account paid $7,642, after $7,305.",
    },
  ],
  explained: [
    {
      id: "note.result",
      because:
        "$656 was due for 2024 and a refund comes for 2025. The new deduction of $6,000 for each of them from age 65 lowers the tax.",
    },
  ],
};
