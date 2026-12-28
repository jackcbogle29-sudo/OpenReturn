import { z } from "zod";
import type { checkGifts } from "../../giftTax/filing.js";
import { limits, type GiftInput } from "../../giftTax/input.js";
import { key, total } from "../../giftTax/shares.js";

const text = z.string().trim().min(1);
const recipient = z.strictObject({
  label: text,
  name: text,
  address: text,
  relationship: text,
  skip: z
    .boolean()
    .optional()
    .describe(
      "Skip person for this donor? Include family and deceased-parent rules before applying an age test.",
    ),
});

const period = z.strictObject({
  year: z.int().min(1982).max(2025),
  office: text,
  taxable: z.number().nonnegative().multipleOf(0.01).max(limits[2025].lifetime),
});

export const donorDetails = z.strictObject({
  first: text.describe("First name and middle initial"),
  last: text,
  ssn: z
    .string()
    .regex(/^(?:\d{9}|\d{3}-\d{2}-\d{4})$/)
    .refine((value) => !/^0{3}-?00-?0{4}$/.test(value)),
  street: text,
  unit: text.optional(),
  city: text,
  state: z.string().regex(/^[A-Z]{2}$/),
  zip: z.string().regex(/^\d{5}(-\d{4})?$/),
  domicile: text,
  citizenship: text,
  extended: z.boolean(),
  prepaid: z.number().nonnegative(),
  foreignTax: z.boolean(),
  restoredExclusion: z.boolean(),
  previous: z
    .array(period)
    .describe(
      "One row per earlier filed year, even when taxable gifts were zero. [] confirms no prior filing.",
    ),
  addressChanged: z.boolean().optional(),
  donees: z.array(recipient),
  married: z
    .boolean()
    .optional()
    .describe("If marriage changed during the year, does Part I line 19 apply?"),
  spread529: z.boolean().optional(),
});
export type DonorDetails = z.infer<typeof donorDetails>;
export type Answer = ReturnType<typeof checkGifts>["answers"][number];
export type Listed = Answer["rows"][number];

// An omission or ambiguity for either giver blocks the household, never just one page.
export function issues(answer: Answer, data: GiftInput, donor: DonorDetails) {
  const stops: string[] = [];
  if (data.household === "changed" && donor.married === undefined)
    stops.push("Confirm marital status for Part I line 19 after a change in marriage.");
  if (donor.previous.length && donor.addressChanged === undefined)
    stops.push("Has the address changed since the last Form 709?");
  if (donor.previous.length > 19)
    stops.push("Schedule B needs a continuation for over 19 periods.");
  if (new Set(donor.previous.map((row) => row.year)).size !== donor.previous.length)
    stops.push("Enter one Schedule B row per prior year.");
  if (donor.foreignTax) stops.push("Foreign gift tax credit needs review.");
  if (donor.restoredExclusion) stops.push("Restored exclusion needs Schedule C.");
  if (donor.prepaid) stops.push("Extension prepayment needs a refund review.");
  if (donor.spread529 || data[answer.owner]?.prior529?.length)
    stops.push("A 529 election or running fifth needs a preparer.");
  if (answer.maySplit && data.split === undefined)
    stops.push("Do the spouses want to split their gifts?");
  const charities = new Set(
    answer.rows.filter((row) => row.kind === "charity").map((row) => key(row.to)),
  );
  if (answer.rows.some((row) => row.kind !== "charity" && charities.has(key(row.to))))
    stops.push("Separate charitable recipients from individuals using distinct labels.");
  const plans = answer.rows.filter((row) => row.kind === "529");
  if (
    donor.spread529 === undefined &&
    plans.some((row) => total(plans, row.to) > limits[2026].annual)
  )
    stops.push("Is a five-year 529 election being made?");
  if (answer.rows.length > 10)
    stops.push("Schedule A needs a continuation for more than ten gifts.");
  for (const row of answer.rows) checkRecipient(row, donor, stops);
  return [...new Set(stops)];
}

function checkRecipient(row: Listed, donor: DonorDetails, stops: string[]) {
  const matches = donor.donees.filter((person) => key(person.label) === key(row.to));
  const person = matches[0];
  if (!person || matches.length !== 1) stops.push("Match exactly one recipient to " + row.to + ".");
  else if (person.skip) stops.push("Schedule A Part 2 for a skip person needs review.");
  else if (person.skip === undefined && row.kind !== "charity" && row.kind !== "Trump account")
    stops.push("Is " + row.to + " a skip person for this giver?");
}
