import type { ExpectedLastYearCheck } from "../family.js";

/* Joint in 2024, one of the two in 2025: the lines of the two returns are not compared. */
export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "household.joint_split",
      why: "The joint return carries $10,698 of long-term loss, $910 and $1,568 of overpayments, and a 2024 tax of $13,866. Used whole, each is wrong for one of the two.",
      answer: {
        says: "Mine: $3,675 of the loss, $455 of the federal and $784 of the California overpayment, $7,333 of the tax. Teodor's: $7,023, $455, $784 and $6,533.",
        outcome: "new_fact",
      },
    },
    {
      id: "household.dependent.silas-abernall",
      why: "The 2024 return claimed two children and this one claims Maren alone. Silas would add a child tax credit and California's dependent credit.",
      answer: {
        says: "Silas lives with Teodor, who claims him. The judgment says so.",
        outcome: "expected_change",
      },
    },
    {
      id: "household.home",
      why: "The 2024 return deducted $18,450 of mortgage interest and $6,118 of property tax, and both are 0 now. A sale of the home would have to be reported.",
      answer: {
        says: "I moved out in December 2024. Teodor kept the house in the settlement and pays the loan. Nothing was sold.",
        outcome: "expected_change",
      },
    },
    {
      id: "form.investment.stonequay-securities",
      why: "It paid $1,306 of dividends in 2024 and has no 2025 form. They would be income here if the account were this filer's.",
      answer: {
        says: "That account is Teodor's, from a parent's estate, and it stayed Teodor's.",
        outcome: "expected_change",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "form.investment.harrowick-brokerage-services",
      why: "Its form is in, for the part of the joint account that this filer kept.",
    },
    {
      id: "form.investment.harrowick-brokerage-services.dividends_fell",
      why: "Dividends fell 41%, less than half: the account was divided in January.",
    },
    {
      id: "form.investment.copperline-savings-bank",
      why: "Its form is in.",
    },
    {
      id: "form.investment.copperline-savings-bank.interest_fell",
      why: "Interest fell 43%, from $413 to $236: a part of the savings left with the other spouse, and rates came down.",
    },
    {
      id: "form.childcare.tidewren-after-school-club",
      why: "Care ended when Silas turned 13 in May 2024, and Maren was 15 then. No child here was under 13 in 2025.",
    },
    {
      id: "line.wages",
      why: "The joint return had two W-2s. This filer's one job is in, with a raise of 3%.",
    },
    {
      id: "line.mortgage_interest",
      why: "household.home asks for the one reason.",
    },
    {
      id: "line.real_estate_tax",
      why: "household.home asks for the one reason.",
    },
    {
      id: "line.gifts_cash",
      why: "The filer said that there were no gifts this year: a stated 0.",
    },
    {
      id: "carry.capital_gains.long_term_loss_carryover",
      why: "The stated $3,675 differs from the return's $10,698 because it is one spouse's share.",
    },
    {
      id: "carry.state_refund",
      why: "None of the $1,568 is income: the $10,000 limit had cut the $14,118 of taxes, and $12,550 would have reached it too.",
    },
    {
      id: "household.state",
      why: "The move was within San Diego.",
    },
  ],
  explained: [
    {
      id: "note.status",
      because: "Joint in 2024 and head of household in 2025, after the divorce of August 2025.",
    },
  ],
};
