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
    item: "In a business the owner does not work in: a section 1231 loss, or an item in 1065 box 11 code B or D to S, or box 13 codes J to AD",
  },
  {
    item: "Small business stock (1065 box 11 codes M to O), section 1061 (box 20 code AM), interest charges (box 20 codes O to Q, 1120-S box 17 codes M to O), section 409A (1065 box 20 code AI)",
  },
  {
    item: "A Schedule K-3 with a controlled foreign corporation, a passive foreign investment company (PFIC) or a foreign corporation's distribution",
    say: "This fund holds foreign companies with their own tax rules.",
  },
  {
    item: "A credit taken back, a bond credit or a transferred credit",
  },
  {
    item: "A trust or estate: a loss in boxes 5 to 8, an amount in box 9, box 11 code E or F, or box 13 codes C to ZZ, or business income on the section 199A statement",
    say: "This part of a trust's K-1 needs a CPA.",
  },
];

export const K1_UNNAMED: ReadonlyArray<K1Unnamed> = [
  {
    item: "The net investment income statement (1065 box 20 code Y, 1120-S box 17 code U)",
    say: "Your income is complete. The 3.8% tax needs a CPA.",
  },
  {
    item: "For a user who itemizes, a gift in 1065 box 13 codes B to G or 1120-S box 12 codes B to G",
    say: "A CPA must figure your deduction for these gifts.",
  },
  {
    item: "A California return with a loss from a K-1's business or rental that the user does not work in, this year's or an earlier year's",
    say: "California figures this loss on its own form. A CPA must do that part.",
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
