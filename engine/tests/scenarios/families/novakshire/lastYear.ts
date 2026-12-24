import type { ExpectedLastYearCheck } from "../family.js";

/*
 * All of the papers are in, and two of them are not for this return: the tuition statement and the
 * savings plan's form of the son who is no longer on it.
 */
export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "household.dependent.dashiell-novakshire",
      why: "The 2024 return claims three children and this one two. A son in college is worth a $500 credit and up to $2,500 for his tuition, and his own return must say whether somebody can claim him.",
      answer: {
        says: "Dashiell turned 24 on March 19, 2025. He finished college in May, has worked full time in Jacksonville since June and files his own return.",
        outcome: "expected_change",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "line.education_credit",
      why: "$5,000 for two students in 2024. Annika's credit is on the return, and her brother's went with him.",
    },
    {
      id: "household.dependent.annika-novakshire",
      why: "She is on both returns: 19, and a full-time student.",
    },
    {
      id: "household.dependent.felix-novakshire",
      why: "He is on both returns.",
    },
    {
      id: "form.wages.gannetfall-truss-panel",
      why: "Gideon's W-2 is in: $88,503 in 2024, $91,416 in 2025.",
    },
    {
      id: "form.wages.heron-lakes-library-district",
      why: "Marisol's W-2 is in, with the raise of October.",
    },
    { id: "line.wages", why: "$149,172 in 2024 and $154,368 in 2025." },
    {
      id: "form.investment.tangelo-lantern-credit-union",
      why: "The letter is in, with both accounts. The certificate was closed in August, and the letter says so.",
    },
    {
      id: "line.interest",
      why: "$2,216 in 2024 and $1,382 in 2025: five months less of the certificate, and a lower rate on the savings.",
    },
    {
      id: "line.withholding",
      why: "$13,626 in 2024 and $14,263 in 2025: 9% of the pay in both years.",
    },
    {
      id: "carry.state_refund",
      why: "Florida has no income tax to refund.",
    },
  ],
  explained: [
    {
      id: "note.child_turned_17.felix-novakshire",
      because:
        "Felix was born on October 2, 2008. The $2,000 child tax credit of 2024 is $500 for 2025, and no answer brings it back.",
    },
  ],
};
