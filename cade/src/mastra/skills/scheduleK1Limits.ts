/*
 * What the return cannot take from a Schedule K-1, and what Cade says. This file is
 * the one list: the schedule-k1 skill prints it, and Cade's scope line points to
 * the skill. When the engine learns an item, take its line out here.
 *
 * The engine decides, K-1 by K-1: notHandled when the K-1 itself cannot go on the
 * return, partsNotHandled when it is on it and a line of another form is blank
 * because of it. The lists only give the words, and an item that is not on them
 * gets the opening sentence. K1_UNNAMED has what no tool can see.
 */

export const K1_STOP =
  "This K-1 has an item the return cannot take yet, so I stop here rather than give you a wrong number.";

export interface K1Limit {
  /* What the K-1 or the return has. Box numbers: Form 1065 (and 8865), then Form 1120-S. */
  item: string;
  /* What Cade adds after the opening sentence. */
  say?: string;
}

/* A part that has words of its own. */
export type K1Part = Required<K1Limit>;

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
    item: "A distribution of more than the owner's basis, a distribution of property, the sale of a part of a partnership interest, or a gain or loss that is left when a partnership closed",
    say: "You may have a gain or a loss on this. A CPA must figure it.",
  },
  {
    item: "Units of one publicly traded partnership in two accounts: all of one account sold at a loss, units left in the other, and more loss than income from the partnership this year",
    say: "You can deduct the loss on these units only up to what the partnership earned you this year. A CPA must split it.",
  },
  {
    item: "A part of the stock of an S corporation that the owner does not work in, sold at a loss, when there is not enough other passive income to cover it",
    say: "You can deduct the loss on these shares only up to what your investments like this one earned this year. A CPA must split it.",
  },
  {
    item: "A partnership interest sold through a broker, when the owner's share of its debts is more than the basis",
    say: "The gain on this sale is more than the price on your Form 1099-B. A CPA must figure it.",
  },
  {
    item: "A partnership interest sold in part through a broker and in part without one, when the partnership has debts",
    say: "One price has your share of the partnership's debts in it and the other has not. A CPA must figure the gain.",
  },
  {
    item: "A partnership that closed with a loss, this year's or an earlier year's, from a rental or a business the owner does not work in",
    say: "A CPA must decide whether you can take the losses that are left.",
  },
  {
    item: "A sold partnership interest with an amount in 1065 box 20 codes AB to AD",
    say: "Part of the gain on this sale is taxed in another way. The partnership's sale schedule goes to a CPA.",
  },
  {
    item: "A sold interest with a part of the price paid after 2025",
    say: "The gain on this sale is taxed as the payments come. A CPA must figure this year's part.",
  },
  {
    item: "More than one activity: 1065 box 23 (but not a publicly traded partnership's) or 1120-S box 19 is checked, or, when a part of the money is not at risk, 1065 box 22 or 1120-S box 18",
    say: "The K-1 covers several businesses. Each needs its own loss limit.",
  },
  {
    item: "Rental real estate of an owner whose main work is real estate",
    say: "Your work in real estate can change how this rental is taxed. A CPA must decide that.",
  },
  {
    item: "A section 1231 loss (1065 box 10, 1120-S box 9) of a rental, or of a business the owner does not work in, unless the partnership is publicly traded",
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
    item: "A K-1 that names an IRA as the partner (1065 box 20 code AR)",
    say: "An IRA's K-1 does not go on your own return. Did it come for your IRA? If so, I will take it off your return.",
  },
  {
    item: "A trust or estate: an amount below 0 in boxes 3 to 8, an amount in box 9, box 11 code E, box 13 codes C to ZZ, or box 14 codes C, D, G and J to M",
    say: "This part of a trust's K-1 needs a CPA.",
  },
];

/* The K-1 is on the return, and partsNotHandled has the reason of a line that is not. */
export const K1_PARTS: ReadonlyArray<K1Part> = [
  {
    item: "An alternative minimum tax item that comes with a statement (1065 box 17 and 1120-S box 15 codes D to F, 1041 box 12 codes G to I), or a large one (codes A to C) of a business whose loss was held back",
    say: "Your income is complete. This item changes a second tax calculation, the alternative minimum tax. A CPA must do it.",
  },
  {
    item: "The 3.8% tax on investment income (Form 8960): the net investment income statement (1065 box 20 code Y, 1120-S box 17 code U), or a payment for your services in 1065 box 4a with nothing in box 14 code A, or one that only box 4c shows",
    say: "Your income is complete. The 3.8% tax needs a CPA.",
  },
  {
    item: "For a user who itemizes, a gift in 1065 box 13 codes B to G or 1120-S box 12 codes B to G",
    say: "A CPA must figure your deduction for these gifts.",
  },
  {
    item: "For a user who itemizes, mortgage interest or investment interest in 1041 box 11 code B",
    say: "A CPA must take this deduction of the trust.",
  },
  {
    item: "Business income on a trust's or an estate's section 199A statement",
    say: "The deduction for this business income needs a CPA.",
  },
  {
    item: "A credit in 1065 box 15 or 1120-S box 13 that has a form of its own (codes E to G, AY and BC)",
    say: "This credit needs a form that a CPA must fill in.",
  },
  {
    item: "A California return whose amounts for this K-1 differ from the federal ones, when the K-1 has a loss, this year's or an earlier year's, and more than one rental or business the user does not work in, or a loss that the basis or the amount at risk limits, also of a business the user works in",
    say: "California figures this loss on its own form, and the K-1 does not show all that the form needs. A CPA must do that part.",
  },
  {
    item: "A California return with a casualty gain or an ordinary gain on business property (1065 box 11 codes B, L and R, 1120-S box 10 code B)",
    say: "California needs its own amount for this gain. A CPA must do that part.",
  },
  {
    item: "A gain on business property (1065 box 10, 1120-S box 9) from a business the user does not work in, on a return with a loss from a rental the user helps to manage",
    say: "How much of the rental's loss you can deduct depends on this gain. A CPA must figure it.",
  },
];

/* Nothing on file tells the tools: Cade looks for it on the paper. */
export const K1_UNNAMED: ReadonlyArray<K1Part> = [
  {
    item: "Rental or business income of a trust or an estate (1041 boxes 6 to 8), on a return with a loss from a rental or a limited partnership that is held back",
    say: "The trust's income does not use up your held-back losses this year, because the IRS has not said how it would. The losses carry to 2026.",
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
  {
    item: "A California return with other income in 1065 box 11 or 1120-S box 10, when column (c) of that line of the California Schedule K-1 is not 0",
    say: "California counts this K-1's other income in another way. A CPA must change that line of your California return.",
  },
];

export const k1LimitLines = K1_LIMITS.map(({ item, say }) =>
  say === undefined ? `  - ${item}.` : `  - ${item} → "${say}"`,
).join("\n");
const partLines = (parts: ReadonlyArray<K1Part>) =>
  parts.map(({ item, say }) => `  - ${item} → "${say}"`).join("\n");
export const k1PartLines = partLines(K1_PARTS);
export const k1UnnamedLines = partLines(K1_UNNAMED);
