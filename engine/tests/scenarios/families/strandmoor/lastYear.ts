import type { ExpectedLastYearCheck } from "../family.js";

/*
 * A quiet family with many changes. Every form of 2025 is in and every answer is given, so a
 * question here would be noise.
 */
export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [],
  mustNotAsk: [
    /* The income. */
    {
      id: "line.wages",
      why: "$508,304 after $479,631: a raise and a larger bonus for each of them, on two W-2s that are both in.",
    },
    { id: "form.wages.vetchling-bay-medical-group", why: "Its W-2 is in, 7% higher." },
    {
      id: "form.wages.brockspan-engineers",
      why: "Its W-2 is in. Another payroll provider prints the name in capitals and with a comma.",
    },
    {
      id: "line.interest",
      why: "$7,316 after $7,690. $48,000 of the old account moved to a new bank, the money of the sales of 2024 is spent, and all the forms are in.",
    },
    {
      id: "form.investment.alderstone-national-bank",
      why: 'The bank\'s form is in, without the "N.A." of last year and 15% lower: the same rate, on $48,000 less since May.',
    },
    {
      id: "form.investment.mossgate-credit-union",
      why: "$14.87 in 2024. The account was closed in January 2025, and a bank reports nothing below $10.",
    },
    {
      id: "form.investment.harrowick-brokerage",
      why: "The statement is in, under the broker's short name.",
    },
    {
      id: "form.investment.harrowick-brokerage.dividends_fell",
      why: "$19,442 after $24,319. A fifth less, since they sold a part of the shares in May 2024.",
    },
    {
      id: "form.investment.harrowick-brokerage.interest_fell",
      why: "$933 after $1,716. The $177,000 of the sales of May 2024 lay in cash until the builder was paid, and what they hold now is Treasury bills.",
    },
    {
      id: "line.dividends",
      why: "The broker's form is in: a fifth less, after the sales of 2024.",
    },
    {
      id: "form.k1.suds-harrow-car-wash-partners",
      why: 'Its Schedule K-1 is in, with "L.P." for "LP". The income rose from $2,914 to $9,762.',
    },
    {
      id: "form.rental.1150-marlinspike-way",
      why: "The condo is still let. It lost $1,900 with a month between two tenants, and earns $1,311 with twelve months of rent.",
    },
    /* The deductions. */
    {
      id: "line.mortgage_interest",
      why: "$17,257 after $17,705 on the home: one loan, one form, one year further down.",
    },
    {
      id: "line.real_estate_tax",
      why: "$12,706 after $11,394: the yearly 2%, and a supplemental bill for the new room.",
    },
    { id: "line.gifts_cash", why: "$5,350 after $6,180." },
    {
      id: "line.gifts_property",
      why: "$420 of clothes in 2024. They said that they gave none in 2025: an answer, not a gap.",
    },
    {
      id: "carry.charitable.carryover",
      why: "The gifts of 2024 were a small part of their income, so nothing was left over, as they say.",
    },
    /* The tax. */
    {
      id: "line.withholding",
      why: "20% of the wages in 2024 and 21% in 2025: she asked for $200 more on each payday from May.",
    },
    {
      id: "line.estimated_tax",
      why: "They made no estimated payment in 2024 either: the tax on the gain was paid with the return.",
    },
    {
      id: "carry.state_refund",
      why: "They owed California $11,084 for 2024. There was no refund, and the Franchise Tax Board sends no Form 1099-G.",
    },
    /* The household. */
    {
      id: "household.dependent.elodie-strandmoor",
      why: "She turned 17 on March 19, 2025 and is on both returns: another credit, not another household. At this income both credits are 0.",
    },
    { id: "household.dependent.casper-strandmoor", why: "He is 13, and on both returns." },
  ],
  explained: [
    {
      id: "note.child_turned_17.elodie-strandmoor",
      because: "She was 16 at the end of 2024 and 17 at the end of 2025.",
    },
    { id: "note.small_source", because: "Mossgate Credit Union paid $14.87 in 2024." },
  ],
};
