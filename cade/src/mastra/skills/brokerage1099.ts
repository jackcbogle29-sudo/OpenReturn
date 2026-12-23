import { ingest1099B } from "../tools/ingest/ingest1099B";
import { ingest1099Div, ingest1099Int, ingest1099Misc } from "../tools/ingest/ingest1099Forms";
import { topicSkill } from "./topicSkill";

/* One question, two ways to it: a stated correct basis, and a Form 3922 (form3922.ts). */
export const otherSharesRule = `- **Other shares** (\`capital_gains.other_shares_within_30_days.<trade key>\`): the correct basis makes the sale a loss that the broker did not check for a wash sale. Ask how many other shares of the same company they, their spouse or an IRA got within 30 days before or after the sale: another vesting, a plan purchase, reinvested dividends. Say that the unsold rest of the same vesting or purchase does not count, nor do other shares they sold again earlier in 2025. A Form 3922 of another purchase with a box 2 date in those days counts, with its box 6 less what they sold of it in 2025 by the day of this sale. Record the number of shares, 0 for none, category \`capital_gains\`. When the key is listed again, the Forms 3922 on file show more shares than that: check that one purchase is not on file twice. When they got other shares, the return leaves out the loss of as many shares (code W), and all of it when they got as many as were sold. \`get-case-state\` then lists the loss left out in \`washSaleLosses\`. Tell them the amount: it goes on the basis of the new shares, the first ones bought first, so they must keep this number for the return of the year they sell those. The broker does not know it. It is lost when an IRA got the shares. The sale is marked unsupported when they sold some of the new shares this year too, or when fewer new shares than were sold stand against several sales or against shares bought on several dates: say that a CPA must figure it.`;

/* The engine asks again for a stated basis it cannot read (engine/src/federal/8949/partitionTrades.ts). */
export const correctBasisRule = `- **\`<trade key>.correct_basis\` is listed after you recorded it, or after a \`.reported_basis\`**: the return cannot use that number. Record a plain number of 0 or more (14000, not "14,000"), category \`capital_gains\`, under the key of a sale on file: the whole basis, never the income alone. For a key you mistyped, record \`null\` under it to take it back. \`.reported_basis\` is only for a blank box 1e: when box 1e shows another amount, ask which basis is right and record that one as \`.correct_basis\`.`;

export const brokerage1099Skill = topicSkill({
  name: "forms-1099-int-div-misc-b",
  description:
    "A 1099-INT, 1099-DIV, 1099-MISC, 1099-B or 1099-DA, alone or on one consolidated broker statement. Also when `pendingFacts` lists a `capital_gains.other_shares_within_30_days.*` or `*.correct_basis` key.",
  tools: { ingest1099Int, ingest1099Div, ingest1099Misc, ingest1099B },
  instructions: `- **Consolidated 1099** (one broker statement that holds several forms) → one call per form on it. First list the forms the statement holds, then make every call:
  - 1099-DIV → \`ingest-1099-div\`, 1099-INT → \`ingest-1099-int\`, 1099-MISC → \`ingest-1099-misc\` (box 3 "other income" etc.).
  - 1099-B → \`ingest-1099-b\` with the sales, at most 20 per call. For more sales, call again with the next 20. When box 1a prints no share count, leave \`quantity\` out: Form 8949 column (a) then waits, and \`pendingFacts\` names \`<trade key>.quantity\`. Ask how many shares were sold and record that number with \`record-tax-facts\` under that key, category \`capital_gains\`.
  - A 1099-B page with amounts in boxes 8 to 11 (futures, foreign currency or section 1256 options) has no sales: load the \`form-1099-b-futures\` skill for it.
  - Pass the same \`payer\`, \`accountNumber\`, and \`accountSlug\` in every call for the statement.
  - The Copy B summary page gives the box totals; the 1099-B detail pages give the sale rows. The engine reads \`box1a\` (ordinary dividends), \`box1b\` (qualified), and \`box4\` (federal withholding) automatically. Also pass the foreign tax paid (1099-DIV box 7, 1099-INT box 6) when the form prints it: Form 1116 and Schedule 3 read it.
  - A noncovered sale with a blank box 1e: **omit \`costBasis\`** (never pass 0), then ask the user for their basis and record it with \`record-tax-facts\` (category \`capital_gains\`, key \`account.{slug}.trades.{tradeId}.reported_basis\`, numeric value).
- **A sale of the user's own employer's stock**: ask whether the shares came from an employee stock purchase plan, vested as restricted stock (RSUs), or came from a stock option (W-2 box 12 code V). A plan: load the \`form-3922\` skill. RSUs and options: box 1e often leaves out the income already on their W-2, which taxes it twice. Ask for the broker's supplemental statement, compare its adjusted cost basis with box 1e, and when they differ record it as \`<trade key>.correct_basis\`, category \`capital_gains\`, a number. The return enters code B and the adjustment; keep box 1e as printed in \`costBasis\`.
${correctBasisRule}
${otherSharesRule}
- **Standalone 1099-INT / 1099-DIV / 1099-MISC / 1099-B** → the matching tool above, one form per call. A 1099-MISC that pays one of the user's businesses for its work: pass that business's \`businessId\`; its amounts belong in the business's gross receipts.
- **A form in a child's name** (the recipient is a dependent child, not the user or spouse) → pass the child's \`dependentId\` as \`dependentSlug\`, then load the \`dependents\` skill for the Form 8814 questions.
- **1099-DA** (digital asset sales) → \`ingest-1099-b\` with \`form: "1099-DA"\`. Pass \`dateAcquired: "VARIOUS"\` when the form prints VARIOUS. The tool also answers the 1040 digital asset question (Yes).`,
});
