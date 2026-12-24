import {
  REAL_ESTATE_SALE_GAPS,
  type MainHomeExclusion,
  type NonqualifiedUsePeriod,
  type PartialExclusionPeriods,
} from "@openreturn/engine/facts";
import { z } from "zod";

/* What record-real-estate-sale asks of one sale. The tool adds the costs up; the model never does. */

const amount = z.number().nonnegative();
const flag = z.boolean().optional();

const cost = z.object({ what: z.string().describe("What it was, in a few words"), amount });
const costs = z.array(cost);
const datedCosts = z.array(
  cost.extend({
    afterDeath: flag.describe(
      "Only with ownedWithLateSpouse true, and then needed: whether it was after the death",
    ),
  }),
);

/*
 * One schema for each field of an engine type: a missing, extra or mistyped
 * field fails to compile. ZodOptional keeps an optional field's key optional.
 */
type SchemasOf<T> = {
  [K in keyof T]-?: undefined extends T[K]
    ? z.ZodOptional<z.ZodType<Exclude<T[K], undefined>>>
    : z.ZodType<T[K]>;
};

const periods: SchemasOf<PartialExclusionPeriods> = {
  monthsOwned: amount.describe(
    "Whole months they owned the home in the 5 years before the sale. Joint return: the time either spouse owned it",
  ),
  monthsLived: amount.describe("Whole months they lived there in the 5 years before the sale"),
  monthsSinceLastExcludedSale: amount
    .optional()
    .describe(
      "Whole months from the sale of the other home whose gain they excluded to this sale. Needed when that was in the 2 years before",
    ),
};

const nonqualifiedUse: SchemasOf<NonqualifiedUsePeriod> = {
  from: z.iso.date().describe("First day it was not the main home, YYYY-MM-DD"),
  to: z.iso.date().describe("The day it became the main home (again), YYYY-MM-DD"),
};

/* The tool writes depreciationAfterMay1997 from `depreciation`, and gift from `howAcquired`. */
export type MainHomeAnswers = Omit<MainHomeExclusion, "depreciationAfterMay1997" | "gift">;

const mainHome: SchemasOf<MainHomeAnswers> = {
  ownershipTestMet: z
    .boolean()
    .describe(
      "They owned the home for at least 2 of the 5 years before the sale. Joint return: true when either spouse did",
    ),
  useTestMet: z
    .boolean()
    .describe(
      "The taxpayer lived in it as their main home for at least 2 of the 5 years before the sale",
    ),
  excludedGainOnAnotherHomeWithinTwoYears: z
    .boolean()
    .describe(
      "In the 2 years before this sale, the taxpayer sold another home and left its gain out of income. Two homes sold this year: true on the later sale when the earlier one's gain was excluded",
    ),
  spouseUseTestMet: flag.describe("Joint return: useTestMet for the spouse"),
  spouseExcludedGainOnAnotherHomeWithinTwoYears: flag.describe(
    "Joint return: excludedGainOnAnotherHomeWithinTwoYears for the spouse",
  ),
  nonqualifiedUseAfter2008: z
    .boolean()
    .describe(
      "After 2008, there was a time before they last lived there when it was not their main home: rented out, or a second home. A time after they moved out for good does not count. Leave out also absences of up to 2 years in all for work, health or an unforeseen event, and military or foreign service",
    ),
  nonqualifiedUse: z
    .array(z.object(nonqualifiedUse))
    .optional()
    .describe("Those times, when nonqualifiedUseAfter2008 is true"),
  ownedFrom: z.iso
    .date()
    .optional()
    .describe(
      "A gift or an inherited home, with nonqualifiedUseAfter2008 true: the day they became the owner, YYYY-MM-DD",
    ),
  depreciationBeforeMay1997: amount
    .optional()
    .describe("Only when there was any: the depreciation from before May 7, 1997"),
  claimsPartialExclusion: flag.describe(
    "Asked when a person does not meet a test: the main reason for the sale was a change of workplace, a health reason or an unforeseeable event",
  ),
  partialExclusion: z
    .object({ taxpayer: z.object(periods).optional(), spouse: z.object(periods).optional() })
    .optional()
    .describe(
      "With claimsPartialExclusion true: the months of each person who does not meet a test",
    ),
  businessOrRentalPartOutsideLivingArea: flag.describe(
    "Only when true: a separate part of the property (a guest house, a store, a barn) was used for business or rented",
  ),
  acquiredInLikeKindExchangeWithinFiveYears: flag.describe(
    "Only when true: they got the home in a section 1031 exchange in the 5 years before the sale",
  ),
  subjectToExpatriateTax: flag.describe(
    "Only when true: they gave up U.S. citizenship or residence and owe the expatriation tax",
  ),
  survivingSpouseWithinTwoYears: flag.describe(
    "Only when true: not a joint return, their spouse died in the 2 years before the sale, and they have not remarried",
  ),
  lateSpouseMetTests: flag.describe(
    "With survivingSpouseWithinTwoYears: just before the death both had lived there 2 of the 5 years, one of them had owned it 2 of the 5 years, and neither had excluded the gain on another home in 2 years",
  ),
  sellerFinanced: flag.describe("Only when true: the buyer pays them over time"),
  vacantLandOrRemainderInterest: flag.describe(
    "Only when true: the sale is of vacant land next to the home, or of a remainder interest in it",
  ),
  electsToReportGain: flag.describe(
    "Only when true: they choose to be taxed on the whole gain, to keep the exclusion for another home",
  ),
  peaceCorpsServiceWithinFiveYears: flag.describe(
    "California return, only when true: they served in the Peace Corps in the 5 years before the sale",
  ),
};

/* The two shares that Publications 523 and 551 give a surviving spouse's basis for (realEstateSaleBasis.ts). */
const lateSpouse = z.object({
  diedOn: z.iso.date().describe("The date of death, YYYY-MM-DD"),
  communityProperty: z
    .boolean()
    .describe(
      "true: community property. They got it while married and living in Arizona, California, Idaho, Louisiana, Nevada, New Mexico, Texas, Washington or Wisconsin, and no deed or agreement made it joint tenancy or one spouse's own. false: joint tenants or tenants by the entirety, half each. Not sure: ask for the deed",
    ),
  valueAtDeath: amount.describe(
    "The whole property's value on the date of death, from an appraisal or the estate's papers, or on the later date that the estate chose. The tool takes the half. With other owners, their part only",
  ),
  landValueAtDeath: amount
    .optional()
    .describe("A rental or business property: the land's part of valueAtDeath; 0 with no land"),
  depreciationAfterDeath: amount
    .optional()
    .describe(
      "With depreciation: the part of it from after the death, when it runs on the new basis; 0 if none",
    ),
  californiaDepreciationAfterDeath: amount
    .optional()
    .describe("With californiaDepreciation: the part of it from after the death"),
});

export const realEstateSaleInput = z.object({
  year: z.number().int(),
  saleId: z
    .string()
    .optional()
    .describe(
      "Only for a sale that is already recorded, its saleId: to correct it, and to add the form that came later",
    ),
  form1099SKey: z.string().optional().describe("The factKey of the sale's Form 1099-S"),
  secondForm1099SKey: z
    .string()
    .optional()
    .describe("Joint return: the factKey of the other spouse's form for the same property"),
  description: z.string().describe("The property's address"),
  /*
   * An inherited home put up for sale "is a capital asset held for investment",
   * its loss deductible, "even though it was the decedent's personal residence and
   * even if you didn't rent it out"; one that a beneficiary lives in is not
   * (irs-pub-559-2025::sec::income-to-include-2::b04, of an estate that sells).
   */
  use: z
    .enum(["main_home", "personal", "investment", "rental", "business"])
    .optional()
    .describe(
      "What the property was when sold. personal: a vacation or second home, a timeshare, or an inherited home that they or their family lived in. investment: land or property held to gain value and not rented; an inherited home that nobody in the family used and that was put up for sale. Leave it out only with notSupported",
    ),
  notSupported: z
    .enum(REAL_ESTATE_SALE_GAPS)
    .optional()
    .describe(
      "Only when one applies; the return then says that this sale needs a CPA, and only description, dateSold, the forms and a rental's rentalId are needed. paid_over_time: the buyer pays in later years too (for a main home whose whole gain is excluded, record the sale with mainHome.sellerFinanced instead); exchange: a section 1031 exchange; foreclosure_or_short_sale: a foreclosure, or a sale for less than the loan; home_rented_when_sold: a rental when sold, in which they lived for 2 of the last 5 years; other_depreciation: bonus or accelerated depreciation, or appliances or furniture sold with it; held_for_resale: bought to fix and resell; price_not_final: part of the price depends on something later; gift_below_basis: a gift worth less than the giver had paid; condemned: sold to a government, or under its threat to take it; former_home_sold_at_loss: once it was theirs they lived in it or used it themselves, then rented it out or held it as an investment, and sold it at a loss; sold_to_related_party: sold at a loss to a relative, or sold to a company or trust of their own; rental_losses_not_used: a former rental, not one when sold, whose losses of earlier years were never allowed; late_spouse_basis: owned with a spouse who has died, and not half each and no community property either (other shares, a half that went to someone else, a property that one of them had inherited), a registered domestic partner instead of a spouse, a rental sold in the year of the death with losses not allowed last year, or a death in 2010 for which the estate chose to pay no estate tax",
    ),
  howAcquired: z
    .enum(["bought", "inherited", "gift"])
    .optional()
    .describe(
      "bought: also built, or an exchange. inherited: not a property that they owned together with a spouse who died (ownedWithLateSpouse). gift: also from a spouse, or from a former spouse because of a divorce",
    ),
  dateAcquired: z.iso
    .date()
    .optional()
    .describe(
      "The date they got it, YYYY-MM-DD. A gift: the date the giver got it. Inherited: leave it out",
    ),
  dateSold: z.iso.date().describe("Date of closing, YYYY-MM-DD"),
  buyer: z
    .enum(["unrelated", "spouse", "relative", "own_company_or_trust"])
    .optional()
    .describe(
      "Who bought it. spouse: also a former spouse because of a divorce. relative: a brother, sister, parent, grandparent, child or grandchild. own_company_or_trust: a company that they and those relatives own more than half of, or a trust that they set up, run or benefit from",
    ),
  personalUseBefore: flag.describe(
    "use rental, business or investment: true when they lived in it or used it themselves at any time after it became theirs; not when they only lived there before that, as with a parent's house",
  ),
  sellersPrice: amount
    .optional()
    .describe(
      "The price of this return's part, before the costs of selling. Only when no Form 1099-S came, when the form's property or services box is checked, when both spouses' forms show the same amount, or with formAlsoCovers",
    ),
  formAlsoCovers: z
    .enum(["another_owner", "another_property"])
    .optional()
    .describe(
      "Only when the user says so: the form's gross proceeds also hold the part of an owner who is not on this return, or the price of another property sold with this one",
    ),
  startingBasis: amount
    .optional()
    .describe(
      "What they paid. Inherited: the value on the date of death. Gift: what the giver had paid. With other owners, their part only",
    ),
  ownedWithLateSpouse: flag.describe(
    "Ask every seller: true when they owned it together with a spouse who has died since, however long ago. The basis is then a new one from that day",
  ),
  lateSpouse: lateSpouse
    .optional()
    .describe(
      "With ownedWithLateSpouse true. Every other answer stays what it was for the couple, as if no one had died: howAcquired and dateAcquired when they got it, startingBasis and landCost what they paid, all of the depreciation. The tool figures the new basis",
    ),
  buyingCosts: costs
    .optional()
    .describe(
      "Title, escrow, recording and transfer costs of the purchase, not the costs of a loan. An empty list when there are none",
    ),
  improvements: datedCosts
    .optional()
    .describe(
      "Additions and improvements that were still there, not repairs. An empty list when none",
    ),
  basisReductions: datedCosts
    .optional()
    .describe(
      "Casualty losses deducted and insurance payments, energy credits taken, points the seller paid for them. An empty list when there are none",
    ),
  sellingExpenses: costs
    .optional()
    .describe(
      "Commissions, transfer tax, escrow, title and legal fees of the sale. An empty list when none",
    ),
  depreciation: amount
    .optional()
    .describe(
      "All straight line depreciation taken or that could have been taken, this year's included; 0 if none. A main home: only what is after May 6, 1997 (mainHome.depreciationBeforeMay1997 has the rest)",
    ),
  rentalLossesNotAllowed: flag.describe(
    "Not a rental or business property when sold, with depreciation: true when losses from renting it out were never allowed (last year's Form 8582)",
  ),
  buyersPartOfTax: amount
    .optional()
    .describe(
      "Only when the form's 'Buyer's part of real estate tax' also holds another owner's or property's part: this return's part of it. 0 when it pays back tax that they paid before this year",
    ),
  mainHome: z
    .object(mainHome)
    .optional()
    .describe("use main_home: the answers for the exclusion of the gain (Publication 523)"),
  rentalId: z
    .string()
    .optional()
    .describe("A rental, also one with notSupported: the propertyId that record-rental returned"),
  businessId: z
    .string()
    .optional()
    .describe(
      "use business: the businessId that record-business returned, or 'none' when no business on this return used it",
    ),
  rentalOrBusiness: z
    .object({
      landCost: amount.describe(
        "The land's part of the cost, as the depreciation schedule shows it, its part of the buying costs included; 0 when no land came with it",
      ),
      landValue: amount.describe(
        "The land's value at the sale, from the property tax bill or an appraisal. The tool splits the price and the selling expenses by the two values",
      ),
      buildingValue: amount.describe("The building's value, from the same place"),
      californiaDepreciation: amount
        .optional()
        .describe("California return, only when it differs: California's total depreciation"),
      partOfHome: flag.describe(
        "A business with a home office: true when the property was the part of their home used for the business, false when it was not",
      ),
    })
    .optional()
    .describe("use rental or business: how the cost and the price split"),
  differentProperty: flag.describe(
    "true: another sale is recorded, and the user said that this one is a different property (then no saleId). false: the property of the saleId, with its address corrected",
  ),
  sourceNote: z.string().default("Real estate sale answers stated by the user"),
});

export type RealEstateSaleInput = z.output<typeof realEstateSaleInput>;
export type Cost = z.output<typeof cost>;
export type DatedCost = z.output<typeof datedCosts>[number];
