import { recordEsppSales } from "../tools/entities/recordEsppSales";
import { ingest3922 } from "../tools/ingest/ingest3922";
import { correctBasisRule, otherSharesRule } from "./brokerage1099";
import { topicSkill } from "./topicSkill";

export const form3922Skill = topicSkill({
  name: "form-3922",
  description:
    "A Form 3922, or the user owns or sold shares bought through an employee stock purchase plan (ESPP). Also when `pendingFacts` lists an `espp.*` key.",
  tools: { ingest3922, recordEsppSales },
  instructions: `- **Form 3922** (stock bought through an employee stock purchase plan; one form for each purchase) → \`ingest-3922\`. One call per form. Copy the boxes with every decimal printed, and leave \`box8\` out when it is blank. The purchase is not taxed. The sale is.
- **A form from an earlier year counts.** The form for shares sold in 2025 is often from the year they were bought. Pass the return's year as \`year\`, not the form's.
- **Two forms with the same boxes 1 and 2** for one person (one purchase moved in two parts): the second call replaces the first. Make one call, with box 6 of both added.
- **What happened to the shares** (\`espp.sales.<form key>\`): for each form, ask whether they sold any of those shares in 2025, and whether any left them another way (a gift, a transfer to someone other than their spouse). When a 1099-B is on file, look for the sales acquired on the box 2 date and ask the user to confirm them. Then call \`record-espp-sales\` with the sales, or with an empty list when none were sold. Ingest the 1099-B first: the call needs each sale's key. A sale that holds shares of several purchases goes in the answer of each form, with that form's shares.
- **A key you recorded is listed again**: the answer does not fit the documents, so find what is wrong and record it again. For \`espp.sales.*\`: a 1099-B sale bought on or soon after the box 2 date at the box 5 price is not named; the shares of the forms do not add up to the sale's quantity (a form is missing); more shares are sold than box 6; the stock split; or the 1099-B's date acquired is more than a few days before box 2 or a month or more after it, so the sale belongs to another form. For \`espp.income_in_w2.*\`: the number is more than the sales make, and Schedule 1 line 8k names both amounts. A sale is missing, they gave you what they paid into the plan, or the employer figured too much and must correct the W-2 (Form W-2c). When the documents are right and still do not fit, say that a CPA must finish it.
- **Never work out the income, the basis or a code.** The return figures them. Do not record this income as \`other_income.stock_options\`, and do not enter code B on the sale.
- **The W-2** (\`espp.income_in_w2.<employer>\`): ask how much of W-2 box 1 is income from selling these shares, and record that number with \`record-tax-facts\` under the key, category \`other\`. 0 is an answer. Box 14 often shows it (ESPP, DISQ), but an ESPP amount in box 14 can also be what they paid into the plan: ask which. If they do not know, ask them to check the last 2025 pay stub or ask payroll. Do not guess.
- **A basis the form does not explain** (\`<trade key>.correct_basis\`): the 1099-B's basis is not what box 5 says the shares cost. Check the form, the share count and a stock split first. If they are right, ask for the broker's supplemental statement and record its adjusted cost basis for the sale, the income included, under that key, category \`capital_gains\`, a number.
${correctBasisRule}
${otherSharesRule}
- **Not figured yet**: shares given away or owned by someone who died in 2025, and a plan sale with its own 1099-B adjustment code that has an amount (a wash sale, code W). Record what the form and the user say, and tell the user that a CPA must figure that sale.
- **No form at hand**: ask for the Form 3922 first; the plan's website has it under tax documents. If they cannot get it, the plan's purchase confirmation may print the same numbers: when it does, record it with \`ingest-3922\` and say so in \`sourceNote\`. Box 8 is the one it can lack. When the price came from the lower of two days' values and the confirmation shows no price for the grant date, wait for the form. Never fill a box from memory, and never work one out.
- **No Form 3922 because the plan is not a section 423 plan** (the discount was on their W-2 the year they bought): there is nothing to ingest. Ask for the broker's supplemental statement and record its adjusted cost basis as \`<trade key>.correct_basis\`, category \`capital_gains\`, a number.
- **Not sold**: the form is recorded and changes nothing this year. Tell them to keep it: they need it the year they sell.`,
});
