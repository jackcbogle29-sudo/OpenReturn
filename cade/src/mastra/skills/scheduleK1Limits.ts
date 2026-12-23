/*
 * What the return cannot take from a Schedule K-1, and what Cade says. This file is
 * the one list: the schedule-k1 skill prints it, and Cade's scope line points to
 * the skill. When the engine learns an item, take its line out here.
 *
 * The engine decides, K-1 by K-1 (the tools' notHandled): the list only gives the
 * words, and an item that is not on it gets the opening sentence.
 */

export const K1_STOP =
  "This K-1 has an item the return cannot take yet, so I stop here rather than give you a wrong number.";

export interface K1Limit {
  /* What the K-1 or the return has. Box numbers: Form 1065 (and 8865), then Form 1120-S. */
  item: string;
  /* What Cade adds after the opening sentence. */
  say?: string;
}

/* An item the tools do not name, because the rest of the K-1 is on the return: Cade looks for it and says the line. */
export type K1Unnamed = Required<K1Limit>;

export const K1_LIMITS: ReadonlyArray<K1Limit> = [
  {
    item: "A section 179 deduction (1065 box 12, 1120-S box 11)",
    say: "A CPA must combine the section 179 amount with your other businesses.",
  },
  {
    item: "Depletion (1065 box 20 code T, 1120-S box 17 code R)",
    say: "Depletion from a K-1 needs a CPA.",
  },
  {
    item: "A distribution of more than the owner's basis, a distribution of property, or the sale of a part of a partnership interest",
    say: "You may have a taxable gain on the distribution or the sale. A CPA must figure it.",
  },
  {
    item: "A sold partnership interest with an amount in 1065 box 20 codes AB to AD",
    say: "Part of the gain on this sale is taxed in another way. The partnership's sale schedule goes to a CPA.",
  },
  {
    item: "More than one activity: 1065 box 22 or 23, or 1120-S box 18 or 19, is checked",
    say: "The K-1 covers several businesses. Each needs its own loss limit.",
  },
  {
    item: "Rental real estate of an owner whose main work is real estate",
    say: "Your work in real estate can change how this rental is taxed. A CPA must decide that.",
  },
  {
    item: "A section 1231 loss (1065 box 10, 1120-S box 9) of a rental, or of a business the owner does not work in",
  },
  {
    item: "In a business the owner does not work in, on a return with a loss from a rental or another such business: a casualty gain (1065 box 11 code B, 1120-S box 10 code B), canceled debt or an ordinary gain (1065 box 11 codes E, L and R)",
    say: "This income could let you deduct more of your losses. A CPA must combine the two.",
  },
  {
    item: "A loss held back in earlier years, when the owner did not work in the business, and this year they do",
    say: "The loss from the earlier years has rules of its own. A CPA must take it.",
  },
  {
    item: "Other income in 1065 box 11 codes D, F, I to K, P, Q and S or 1120-S box 10 codes D to G, I to K and S, and a net casualty loss (code B)",
  },
  {
    item: "A loss of ordinary income from investments that the statement names, such as a foreign currency (section 988) loss (1065 box 11 codes A and ZZ, 1120-S box 10 codes A and ZZ)",
    say: "The IRS instructions give no line for this loss. A CPA must place it.",
  },
  {
    item: "Other deductions in 1065 box 13 codes J, N to P, R, S and V to AD, or 1120-S box 12 codes J, M, O and W to AC",
  },
  {
    item: "Royalties below 0 (1065 box 7, 1120-S box 6)",
  },
  {
    item: "Small business stock (1065 box 11 codes M to O, 1120-S box 10 codes M to O), interest charges (1065 box 20 codes O to Q, 1120-S box 17 codes M to O), section 409A (1065 box 20 code AI)",
  },
  {
    item: "A Schedule K-3 with a controlled foreign corporation, a passive foreign investment company (PFIC) or a foreign corporation's distribution",
    say: "This fund holds foreign companies with their own tax rules.",
  },
  {
    item: "A long-term gain on a K-1 with section 1061 information (1065 box 20 code AM), for a user who got the interest for work in an investment business",
    say: "Part of this gain is taxed at a higher rate. A CPA must figure it.",
  },
  {
    item: "A credit taken back, a bond credit or a transferred credit",
  },
  {
    item: "A trust or estate: a loss in boxes 5 to 8, an amount in box 9, box 11 code E, or box 13 codes C to ZZ, or business income on the section 199A statement",
    say: "This part of a trust's K-1 needs a CPA.",
  },
];

export const K1_UNNAMED: ReadonlyArray<K1Unnamed> = [
  {
    item: "An alternative minimum tax item from oil, gas or a statement (1065 box 17 codes D to F, 1120-S box 15 codes D to F), or a large one (codes A to C) of a business whose loss was held back",
    say: "Your income is complete. These items change a second tax calculation, the alternative minimum tax. A CPA must do it.",
  },
  {
    item: "The net investment income statement (1065 box 20 code Y, 1120-S box 17 code U)",
    say: "Your income is complete. The 3.8% tax needs a CPA.",
  },
  {
    item: "For a user who itemizes, a gift in 1065 box 13 codes B to G or 1120-S box 12 codes B to G",
    say: "A CPA must figure your deduction for these gifts.",
  },
  {
    item: "A California return with a K-1 from a rental or a business the user does not work in, and a loss from any such rental or business, this year's or an earlier year's (a publicly traded partnership counts only with a loss of its own)",
    say: "California figures this loss on its own form. A CPA must do that part.",
  },
  {
    item: "A gain on business property (1065 box 10, 1120-S box 9) from a business the user does not work in, on a return with a loss from a rental the user helps to manage",
    say: "How much of the rental's loss you can deduct depends on this gain. A CPA must figure it.",
  },
  {
    item: "A reportable transaction (1065 box 20 code AW, 1120-S box 17 code AW)",
    say: "This K-1 names a transaction that must be disclosed. Ask the partnership or the corporation whether you must file Form 8886 too: there is a penalty for not filing it.",
  },
  {
    item: "Property the user gave to a partnership whose K-1 has 1065 box 20 code AL",
    say: "The gain on the property you put in follows rules of its own. A CPA must look at it.",
  },
  {
    item: "Farming or fishing income (1065 box 20 code AN)",
    say: "You may be able to lower your tax with income averaging (Schedule J). Ask a CPA if this income is much higher than in the last three years.",
  },
  {
    item: "Income the K-1 reports for another state",
    say: "This K-1 reports income in other states. They may want their own return.",
  },
];

export const k1LimitLines = K1_LIMITS.map(({ item, say }) =>
  say === undefined ? `  - ${item}.` : `  - ${item} → "${say}"`,
).join("\n");
export const k1UnnamedLines = K1_UNNAMED.map(({ item, say }) => `  - ${item} → "${say}"`).join(
  "\n",
);
