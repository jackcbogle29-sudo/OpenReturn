import { z } from "zod";

/*
 * Form 709 instructions, What's New, Annual Exclusion, Line B and Table of Basic Exclusion and Credit Amounts.
 * Earlier rows bound still-running elections (Form 709 instructions for the contribution year).
 */
export const limits = {
  2021: { annual: 15000 },
  2022: { annual: 16000 },
  2023: { annual: 17000 },
  2024: { annual: 18000 },
  2025: { annual: 19000, spouse: 190000, plan: 95000, lifetime: 13990000, credit: 5541800 },
  2026: { annual: 19000, spouse: 194000, plan: 95000, lifetime: 15000000, credit: 5945800 },
};

const label = z.string().trim().min(1);
const amount = z.number().positive().multipleOf(0.01).max(9000000000000);
const donor = z.strictObject({
  status: z
    .enum(["US", "nonresident noncitizen", "died"])
    .optional()
    .describe("US means a living US citizen or gift-tax resident."),
  prior529: z
    .array(
      z.strictObject({
        child: label,
        year: z.int(),
        elected: amount,
        filed: z.boolean().optional(),
      }),
    )
    .optional()
    .describe(
      "Active choices only. [] confirms none. Was each election made on the contribution year's filed 709?",
    ),
  trumpTax: z
    .boolean()
    .optional()
    .describe("Would the personal contributions incur gift or GST tax after credit and exemption?"),
  otherReturn: z
    .boolean()
    .optional()
    .describe("Required to file or otherwise filing for another reason?"),
  history: z
    .array(
      z.enum([
        "unused exclusion from deceased spouse",
        "gift tax ever paid or due",
        "gifts before 1982",
        "earlier unfiled return",
        "already filed for this year",
        "late or declined GST allocation",
      ]),
    )
    .optional()
    .describe("Check these stops once filing is due. [] confirms none."),
});

// Rev. Proc. 2026-25 §4.02(2).
export const contributionQuestion =
  "Were personal Trump account contributions made by cash, check, money order, or electronic funds transfer?";

const gift = z.strictObject({
  to: z
    .array(label)
    .min(1)
    .max(2)
    .describe(
      "Use the same distinct label for each recipient throughout. Two means an equal gift to both.",
    ),
  owner: z
    .enum(["giver", "partner", "joint", "community"])
    .describe(
      "For a joint bank account, ask who put the money in and whether it was community property. Use joint only for confirmed equal ownership.",
    ),
  amount: amount.describe("The entire transfer in dollars, before dividing."),
  date: z.iso.date(),
  kind: z.enum([
    "cash",
    "check",
    "spouse",
    "charity",
    "tuition",
    "medical",
    "529",
    "Trump account",
    "outside contribution",
    "political",
    "501(c)(4)-(6)",
    "own revocable trust",
    "bank signer",
    "future interest",
    "below-market loan",
    "trust",
    "entity gift",
    "real estate",
    "business interest",
    "art",
    "digital assets",
    "discount",
    "forgiven loan",
    "bargain sale",
    "added title",
    "brokerage title",
    "ABLE",
    "529 beneficiary change",
    "late custodial transfer",
    "shares",
    "partial spouse interest",
    "car",
    "jewelry",
    "savings bond",
    "insurance policy",
    "other",
  ]),
  detail: label.optional().describe("Name an unlisted transfer when kind is other."),
  deposited: z.iso
    .date()
    .optional()
    .describe("For a qualifying personal check, date deposited, cashed or presented."),
  direct: z.boolean().optional(),
  reimbursedOn: z.iso.date().optional(),
  skip: z
    .boolean()
    .optional()
    .describe(
      "Is the Trump account beneficiary a skip person for this giver? Ask only when reporting.",
    ),
  reimbursed: z.number().nonnegative().multipleOf(0.01).optional(),
  marriedThen: z
    .boolean()
    .optional()
    .describe(
      "Use kind spouse for outright money to a husband or wife. Were they married on the gift date?",
    ),
  citizen: z.boolean().optional().describe("US citizen spouse on the gift date"),
  cashContribution: z.boolean().optional().describe(contributionQuestion),
  birthYear: z.int().optional(),
  loanPeak: amount
    .optional()
    .describe("Highest total outstanding between the two people on any day"),
  investment: z.boolean().optional(),
});

export const giftInput = z.strictObject({
  year: z.union([z.literal(2025), z.literal(2026)]),
  household: z.enum(["single", "married", "changed", "domestic partners"]),
  giver: donor,
  partner: donor.optional(),
  gifts: z.array(gift),
  split: z
    .boolean()
    .optional()
    .describe("Considering a gift-splitting election. Never divide the amounts yourself."),
});
export type GiftInput = z.infer<typeof giftInput>;
export type Gift = GiftInput["gifts"][number];
export type Owner = "giver" | "partner";
export type Share = {
  to: string;
  date: string;
  amount: number;
  kind: Gift["kind"] | "fifth";
  source: number;
};
