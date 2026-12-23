import type { ExpectedLastYearCheck } from "../family.js";

/*
 * Joint in 2024, the survivor alone in 2025: the check compares the payers of the two
 * returns and not their lines (src/yearOverYear/evaluate.ts, isSplitYear).
 */
export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "form.investment.thistlemark-life-insurance",
      why: "It paid $742 of interest in 2024 and has no 2025 form. Life insurance itself is not taxed, but money left with the insurer earns interest that is.",
      answer: {
        says: "That was the interest on Lorelle's policy from the day she died to the day the check came, in November 2024. I took it all at once, and nothing is left there.",
        outcome: "expected_change",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "line.social_security",
      why: "The $18,936 of 2024 was Lorelle's disability benefit, and it ended with her death. A preparer would still ask, because a parent of a child under 16 can have a benefit too. The check cannot: it compares no line once a joint return has become one person's.",
    },
    {
      id: "form.k1.estate-hesper-wyndlemoor",
      why: "Its 2024 K-1 was the final one: his mother's estate is closed.",
    },
    {
      id: "form.wages.wexcombe-college",
      why: "Its W-2 is in, with a raise of 3%.",
    },
    {
      id: "form.retirement.ashlarton-retirement-trust",
      why: "Its Form 1099-R is in, with more taken than in 2024: a new roof.",
    },
    {
      id: "form.investment.palmetto-finch-credit-union",
      why: "Its form is in. The insurance money has been there since November 2024.",
    },
    {
      id: "form.investment.vellacott-brokerage",
      why: "Its form is in, with a whole year of dividends on his mother's shares.",
    },
    {
      id: "line.withholding",
      why: "Lorelle's 10% on her benefits is gone with them, and he has 20% taken from the IRA in place of it.",
    },
    {
      id: "household.dependent.tamsin-wyndlemoor",
      why: "Tamsin is on both returns.",
    },
  ],
  explained: [
    {
      id: "note.status",
      because:
        "Joint for 2024, the year of the death, and a qualifying surviving spouse for the two years after it while Tamsin lives at home.",
    },
  ],
};
