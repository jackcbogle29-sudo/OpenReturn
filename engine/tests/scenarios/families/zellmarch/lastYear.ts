import type { ExpectedLastYearCheck } from "../family.js";

export const lastYearCheck: ExpectedLastYearCheck = {
  mustAsk: [
    {
      id: "form.investment.gulf-heron-community-bank",
      why: "The certificate paid $6,812 in 2024. Among 14 payers nobody misses one form, and the IRS has its copy.",
      answer: {
        says: "They stopped mailing them. It was on the bank's website: $5,610.25.",
        outcome: "document_arrives",
      },
    },
    {
      id: "form.investment.marshgate-savings-bank",
      why: "It paid $6,204 in 2024 and has no form. A form of Kestrel Row Bank, a name that is new, pays $5,009. If they are not one account, a form is missing.",
      answer: {
        says: "That is Kestrel Row now. The bank changed its name in March, and the certificate still ends in 4417.",
        outcome: "expected_change",
      },
    },
  ],
  mustNotAsk: [
    {
      id: "form.investment.clearfern-health-savings-bank",
      why: "$12.63 in 2024, and the account was closed in January. A payer of less than $10 sends no form.",
    },
    {
      id: "form.investment.first-prairie-bank",
      why: "Both forms are in, 16% lower. The bank only prints its name another way.",
    },
    {
      id: "form.investment.alderstone-national-bank",
      why: 'Both forms are in, 19% lower, with "N.A." after the name.',
    },
    {
      id: "form.investment.alderstone-national-bank-prairie-city",
      why: "Another bank than Alderstone National Bank, and its form is in.",
    },
    { id: "form.investment.copperline-savings-bank", why: "Both forms are in, 20% lower." },
    {
      id: "form.investment.pennywhistle-direct-bank",
      why: "Both forms are in. His fell more, because 2024 had $300 for opening the account.",
    },
    {
      id: "form.investment.sandhopper-federal-credit-union",
      why: "Both forms are in, under the short name SANDHOPPER FCU.",
    },
    {
      id: "form.investment.vellacott",
      why: "Its form is in: the same Treasury note, and a little more in dividends.",
    },
    { id: "form.investment.brindlecroft-growth-fund", why: "Its form is in, 3% higher." },
    {
      id: "form.investment.hallowmere-international-index-fund",
      why: "Its form is in, 6% higher.",
    },
    { id: "form.investment.quillwater-municipal-bond-fund", why: "Its form is in, 1% higher." },
    {
      id: "line.interest",
      why: "The total falls by a fifth with the rates, and the one missing form has its own question.",
    },
    { id: "line.dividends", why: "They rose from $24,579 to $25,454." },
    { id: "line.ira", why: "The same $8,000 a month." },
    { id: "line.estimated_tax", why: "Four payments of $2,400 after four of $2,500." },
    { id: "line.withholding", why: "15% of the IRA money in both years." },
  ],
  explained: [
    {
      id: "note.small_source",
      because: "Clearfern paid $12.63 in 2024, so no form is needed for a year with less than $10.",
    },
  ],
};
