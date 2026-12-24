import type { ExpectedLastYearCheck } from "../family.js";

/*
 * All of her documents are in. One of them is misread, and the rate gives it away: 23% of her pay was
 * withheld for 2024, and 3% for 2025 as the photo reads.
 */
export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "line.withholding",
      why: "What was withheld is tax already paid. With the box as it was read, the return asks her for $85,418.18 that her employer has sent in.",
      answer: {
        says: "Box 2 of the paper W-2 is $94,909.08. The picture had lost the point and the last digit.",
        outcome: "new_fact",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "line.wages",
      why: "Box 1 rose from $322,512 to $367,726: a raise in March 2025 and a bonus of $71,480 after one of $38,412.",
    },
    {
      id: "form.wages.quorrinvale-biologics",
      why: "The W-2 is in. It is one box of it that is wrong, not the form that is missing.",
    },
    {
      id: "form.k1.quillfeather-family-trust",
      why: "It is in. The trust's new accountant prints the date of the trust after its name, and the tax ID is the same.",
    },
    {
      id: "form.investment.vellacott-brokerage",
      why: "The consolidated form is in, with a little more of each dividend than for 2024.",
    },
    {
      id: "form.investment.copperline-savings-bank",
      why: "The form is in: $7,215 in 2024, $8,512 in 2025. What was left of the ferry shares went there in April.",
    },
    {
      id: "line.interest",
      why: "$8,723 in 2024 and $9,783 in 2025, with the $1,186 of the trust.",
    },
    {
      id: "line.dividends",
      why: "$10,982 in 2024 and $11,464 in 2025.",
    },
    {
      id: "line.tax_exempt_interest",
      why: "$1,988 in 2024 and $2,047 in 2025, from the same fund.",
    },
    {
      id: "line.gifts_cash",
      why: "Checks fell from $9,850 to $1,875, and she gave both the amount and the reason: $9,647 of shares went to the land trust instead.",
    },
    {
      id: "carry.prior_year.form_6251",
      why: "The 2024 return prints its minimum tax of $41,843, and the credit for it is taken from there. She has said nothing against it.",
    },
    {
      id: "carry.prior_year.ca_amt",
      why: "The same for California: $8,571 on the 2024 Schedule P.",
    },
    {
      id: "carry.state_refund",
      why: "She owed California $8,474 for 2024, so no refund was paid and no Form 1099-G comes.",
    },
    {
      id: "line.estimated_tax",
      why: "She made no estimated payments for 2024 either: the $52,081 was paid with the return.",
    },
    {
      id: "household.home",
      why: "The same rented apartment in both years.",
    },
  ],
};
