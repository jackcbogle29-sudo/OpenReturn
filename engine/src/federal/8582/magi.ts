/*
 * Form 8582 line 6: modified adjusted gross income, built from AGI's parts
 * (irs-8582-inst-2025::sec::line-6::b01). It leaves out passive activity income
 * and loss (irs-pub-925-2025::sec::rental-activities::b10), so it reads no line
 * that Form 8582's allowed losses feed: not Form 1040 lines 8–11, not Schedule 1
 * line 5. It adds recharacterized nonpassive income (line-6::b02). Also left
 * out: taxable social security (1040 line 6b), the IRA
 * deduction (Schedule 1 line 20), section 501(c)(18) contributions (line 24f),
 * half of self-employment tax (line 15) and student loan interest (line 21).
 * With Form 8815, interest is Schedule B line 2, before the EE/I bond
 * exclusion (Pub. 925 MAGI is figured without it), so the two forms do not
 * read each other. The FDII/GILTI deduction is not modeled, so nothing is
 * added back for it. A Form 4835 farm rental counts only when a real estate
 * professional materially participated in it (nonpassiveFarmRentals). The K-1s:
 * Schedule E Part II's nonpassive columns (nonpassivePartII), Part III's
 * total (trustIncome) and the sale of an interest (line7aWithoutPassiveSales).
 * The passive activities' part of Form 4797 comes out too (form4797Income.ts).
 */

import { atLeast, numberOrBlank, roundDollars, sum } from "../../money.js";
import type { Form4835FilingInfo } from "../4835/filingInfo.js";
import { isGap } from "../4835/lines.js";
import type { PassThroughEntity, PassThroughItem } from "../passThrough/items.js";
import { limitContextFrom } from "../passThrough/limits.js";
import { isPassiveItem } from "../passThrough/passiveGroups.js";
import { isPubliclyTraded } from "../passThrough/publiclyTraded.js";
import { allowedWithRoute, routeEntities } from "../passThrough/routing.js";
import { isRentalActivity, selfRentalState } from "../rentals/passive.js";
import { educatorExpensesBeforeExclusion } from "../schedule-1/adjustments.js";
import { allowableLoss, form1040Line7a } from "../schedule-d/lines.js";
import type { RentalProperty } from "../schedule-e/filingInfo.js";
import { line21OfProperty } from "../schedule-e/lines.js";
import { hasPartII } from "../schedule-e/partII.js";
import { partIIIEntities } from "../schedule-e/partIII.js";
import { rentalDispositionState } from "./activities.js";
import type { Form8582FilingInfo } from "./filingInfo.js";
import { passiveForm4797Income } from "./form4797Income.js";

/*
 * What line 6 reads: other forms' fields by full id (form-1040.line.1z), so
 * FTB 3801 line 6, which takes this amount, reads it with its own accessor.
 */
export type MagiFields = { readonly [fullFieldId: string]: unknown };

/* The filing info line 6 reads. */
export type MagiInfo = Pick<
  Form8582FilingInfo,
  | "adoptionBenefits"
  | "educatorExpenses"
  | "hasBusiness"
  | "rentalProperties"
  | "form4797Activities"
  | "passiveK1Activities"
  | "passThroughEntities"
  | "passThroughLimitContext"
  | "filingStatus"
  | "mustFile"
> &
  Pick<Form4835FilingInfo, "farmRentals">;

/*
 * Form 1040 income lines with no passive activity amount; line 2b is
 * interestBeforeExclusion and line 7a is line7aWithoutPassiveSales.
 */
const FORM_1040_INCOME = ["line.3b", "line.4b", "line.5b"];

/* Line 1z's parts but line 1f, the taxable employer adoption benefits (Form 8839 line 31). */
const WAGES_WITHOUT_LINE_1F = [
  "line.1a",
  "line.1b",
  "line.1c",
  "line.1d",
  "line.1e",
  "line.1g",
  "line.1h_amount",
];

/*
 * Wages without "the exclusion of amounts received under an employer's
 * adoption assistance program" (irs-8582-inst-2025::sec::line-6::b01;
 * usc-26-2025::sec::s469::i-3-E): line 1z with every W-2 box 12 code T benefit
 * in it, taxable or excluded, as Form 8839's own MAGI worksheet adds line 23
 * to line 1z without line 1f (federal/8839/partIII.ts). Line 1f is not read:
 * Form 8839 line 31 reads Form 1040 line 11b, which this line feeds, and a
 * negative line 1f (benefits of an earlier year excluded now) is an exclusion too.
 * Nor is Form 8839 line 30, the excluded part: its line 25 adds Schedule 1 line
 * 10, which takes the passive losses that line 6 limits, so the two forms would
 * read each other. Adding every benefit to the wages leaves the same amount
 * out of the exclusion with no such loop.
 */
function wagesWithoutAdoptionExclusion(form: MagiFields, info: MagiInfo): number {
  const benefits = info.adoptionBenefits ?? 0;
  const adoption = benefits > 0 || info.mustFile?.["form-8839"]?.value === true;
  if (!adoption) return sum(form["form-1040.line.1z"]);
  return sum(...WAGES_WITHOUT_LINE_1F.map((line) => form[`form-1040.${line}`])) + benefits;
}

const interestBeforeExclusion = (form: MagiFields, info: MagiInfo) =>
  info.mustFile?.["form-8815"]?.value === true
    ? form["schedule-b.0.line.2_total_interest"]
    : form["form-1040.line.2b"];

/* Schedule 1 Part I, less line 5 (Schedule E) and the totals. */
const SCHEDULE_1_INCOME = [
  "0.line.1",
  "0.line.2a",
  "0.line.3",
  "0.line.4",
  "0.line.6",
  "0.line.7",
  "0.line.9",
];

/*
 * Schedule 1 Part II, less lines 15, 20 and 21; line 24f comes out of line 25
 * below. Line 11 is taken before Form 8815's exclusion (adjustmentsOf).
 */
const SCHEDULE_1_ADJUSTMENTS = [
  "1.line.12",
  "1.line.13",
  "1.line.14",
  "1.line.16",
  "1.line.17",
  "1.line.18",
  "1.line.19a",
  "1.line.23",
  "1.line.25",
];

/* Line 6 reads line 21 of a nonpassive property, a passive self-rental, or a completely disposed rental. */
function readsLine21(property: RentalProperty): boolean {
  if (property.passive === false) return true;
  if (property.passive === true && property.value.disposedOfEntirely === true) return true;
  return property.passive === true && property.value.propertyType === "self_rental";
}

/*
 * The part of a property's line 21 that line 6 counts. A nonpassive rental
 * activity is a real estate professional's (rental-activities::b01), whose loss
 * is left out, so it counts only as income. A royalty or a materially
 * participated short stay (not a rental activity) counts either way. A passive
 * self-rental counts only its net income, recharacterized as nonpassive
 * (line-6::b02); with a prior-year loss the property waits (placementOf).
 * A passive rental completely disposed of with an overall loss counts its
 * Schedule E net less released prior-year unallowed loss
 * (irs-8582-inst-2025::sec::reporting-an-entire-disposition-on-form-4797-or::b02).
 */
function line6Amount(property: RentalProperty, info: MagiInfo, net: number): number | undefined {
  const { value } = property;
  if (property.passive) {
    const disposition = rentalDispositionState(property, info, net);
    if (disposition === "waits") return undefined;
    if (disposition === "overall_loss") {
      return net - roundDollars(value.priorYearUnallowedLoss ?? 0);
    }
    return selfRentalState(value, net) === "recharacterized" ? net : 0;
  }
  const professionalRental = value.propertyType !== "royalties" && isRentalActivity(value) === true;
  return professionalRental ? atLeast(0, net) : net;
}

/* Schedule E line 21 as line 6 counts it; undefined while a column it reads is blank. */
function nonpassiveScheduleE(form: MagiFields, info: MagiInfo) {
  let total = 0;
  for (const property of info.rentalProperties ?? []) {
    if (!readsLine21(property)) continue;
    const net = line21OfProperty((fieldId) => form[fieldId], property);
    if (net === undefined) return undefined;
    const amount = line6Amount(property, info, net);
    if (amount === undefined) return undefined;
    total += amount;
  }
  return total;
}

/*
 * Form 4835 farm rentals a real estate professional materially participated
 * in: not passive (irs-4835-inst-2025::sec::line-34::b01), so line 6 counts
 * their income and, as for a rental, leaves out "any rental real estate loss
 * allowed to real estate professionals" (line-6::b01). A passive farm rental
 * stays out. Schedule E line 40 holds them, and is read so a gap there passes
 * on to line 6 (gapsOnRead.ts). Undefined while a farm's net or answer waits.
 */
function nonpassiveFarmRentals(form: MagiFields, info: MagiInfo): number | undefined {
  const farms = info.farmRentals ?? [];
  if (farms.length === 0) return 0;
  if (farms.some((farm) => farm.nonpassive === undefined)) return undefined;
  const nonpassive = farms.filter((farm) => farm.nonpassive === true);
  if (nonpassive.length === 0) return 0;
  if (form["schedule-e.1.line.40_net_farm_rental_income"] === undefined) return undefined;
  const nets = nonpassive.map((farm) =>
    farm.net === undefined || isGap(farm.net) ? undefined : atLeast(0, farm.net),
  );
  return nets.includes(undefined) ? undefined : sum(...nets);
}

type K1Info = Pick<MagiInfo, "passThroughEntities" | "passThroughLimitContext" | "filingStatus">;

/* The Schedule E Part II amounts to count from the K-1s of these entities; undefined while one is not routed. */
function partIIAmounts(
  info: K1Info,
  ofEntity: (entity: PassThroughEntity) => boolean,
  counts: (entity: PassThroughEntity, item: PassThroughItem) => boolean,
): number | undefined {
  const entities = info.passThroughEntities ?? [];
  if (!entities.some(ofEntity)) return 0;
  const amounts = routeEntities(entities, limitContextFrom(info))
    .filter(({ entity }) => ofEntity(entity))
    .map((entry) =>
      entry.kind === "routed"
        ? sum(
            ...allowedWithRoute(entry, "schedule_e_part_ii")
              .filter((item) => counts(entry.entity, item))
              .map((item) => item.amount),
          )
        : undefined,
    );
  return amounts.includes(undefined) ? undefined : roundDollars(sum(...amounts));
}

/*
 * The losses an entire disposition releases (Schedule E column (g), its own row
 * and its PYA row): line 6 takes "into account the overall loss from the
 * disposition" (irs-8582-inst-2025::sec::reporting-an-entire-disposition-on-form-4797-or::b02);
 * the gain is already in Form 1040 line 7a. Only the released activity's items:
 * the K-1's nonpassive amounts (guaranteed payments, a materially participated
 * box 1) are already in columns (k) and (i) (line-6::b01). Form 8582-CR reads it
 * too (8582-cr/returnInputs.ts).
 */
export const releasedLosses = (info: K1Info): number | undefined =>
  partIIAmounts(
    info,
    (entity) => entity.holding?.disposedOfEntirely === true && !isPubliclyTraded(entity),
    (_, item) => item.releasedByDisposition === true,
  );

/*
 * A publicly traded partnership is not on Form 8582, and its net gain "is
 * included in modified adjusted gross income (MAGI) for purposes of figuring on
 * Form 8582 the special allowance"
 * (irs-1065k1-inst-2025::sec::passive-activity-limitations::b11). That gain is all
 * of its income less all of its losses: column (k), already counted, and
 * columns (h) less (g), with a gain on the sale of the interest in Form 1040
 * line 7a. With an overall loss (h) and (g) are equal, unless its sale released
 * every loss.
 */
const publiclyTradedPassive = (info: K1Info): number | undefined =>
  partIIAmounts(info, isPubliclyTraded, isPassiveItem);

/*
 * Form 1040 line 7a without the gain on a K-1 interest sold at an overall gain:
 * Form 8582 takes that gain as passive income (Part V column (a);
 * passThrough/passiveActivity.ts), and line 6 leaves passive income out
 * (irs-pub-925-2025::sec::rental-activities::b10). Schedule D holds the gain
 * with the return's other sales, so line 7a is figured again without it, with
 * the same limit on a net loss. So is a passive activity's gain in Schedule D
 * line 11 (form4797Gain). Undefined while Schedule D line 16 waits.
 */
function line7aWithoutPassiveSales(
  form: MagiFields,
  info: MagiInfo,
  form4797Gain: number,
): number | undefined {
  const k1s = info.passiveK1Activities?.rows ?? [];
  const gains = sum(form4797Gain, ...k1s.map((row) => row.saleGain));
  if (gains === 0) return numberOrBlank(form["form-1040.line.7a"]) ?? 0;
  const line16 = numberOrBlank(form["schedule-d.1.line.16_combined_gain_loss"]);
  if (line16 === undefined) return undefined;
  return form1040Line7a(line16 - gains, allowableLoss(line16 - gains, info.filingStatus));
}

/*
 * The trust K-1s' income, Schedule E Part III line 37. Box 5 (column (f)) is not
 * passive. Boxes 6 to 8 (column (d)) are not on Form 8582 (decision
 * passThrough-8), and line 6 leaves out only "Passive activity income or loss
 * included on Form 8582" (irs-pub-925-2025::sec::rental-activities::b10).
 * Undefined while Part III has a row and its total is not a number.
 */
function trustIncome(form: MagiFields, info: MagiInfo): number | undefined {
  if (partIIIEntities(info).length === 0) return 0;
  return numberOrBlank(form["schedule-e.1.line.37_total_estate_trust_income"]);
}

/*
 * Schedule E Part II's nonpassive columns: column (k) less column (i). Line 6
 * leaves out passive income and loss only; a nonpassive K-1 amount, the overall
 * loss of an entire disposition (releasedLosses) and a publicly traded
 * partnership's amounts (publiclyTradedPassive) count. Undefined while Part II
 * has a row and its total is not a number.
 */
function nonpassivePartII(form: MagiFields, info: MagiInfo) {
  if (!hasPartII(info)) return 0;
  const line32 = numberOrBlank(form["schedule-e.1.line.32_total_partnership_s_corp_income"]);
  const released = releasedLosses(info);
  const traded = publiclyTradedPassive(info);
  if (line32 === undefined || released === undefined || traded === undefined) return undefined;
  return (
    sum(form["schedule-e.1.line.29a_totals_col_k"]) -
    sum(form["schedule-e.1.line.29b_totals_col_i"]) +
    released +
    traded
  );
}

/* Line 6, not less than zero; undefined while a part of it is unknown. */
export function modifiedAgi(form: MagiFields, info: MagiInfo): number | undefined {
  const combined = modifiedAgiBeforeFloor(form, info);
  return combined === undefined ? undefined : atLeast(0, combined);
}

/*
 * Line 6 before its floor at zero: below zero when the nonpassive amounts are a
 * loss. Form 8582-CR lines 10 and 22 add net passive income to it before the
 * floor (federal/8582-cr/returnInputs.ts). Undefined while a part is unknown.
 */
export function modifiedAgiBeforeFloor(form: MagiFields, info: MagiInfo): number | undefined {
  // As on Schedule 1 line 10: a business whose line 3 waits.
  if (info.hasBusiness === true && form["schedule-1.0.line.3"] === undefined) return undefined;
  const sold = passiveForm4797Income((fieldId) => form[fieldId], info);
  if (sold === undefined || sold === "gap") return undefined;
  const parts = [
    nonpassiveScheduleE(form, info),
    nonpassivePartII(form, info),
    trustIncome(form, info),
    nonpassiveFarmRentals(form, info),
    line7aWithoutPassiveSales(form, info, sold.capital),
  ];
  if (parts.includes(undefined)) return undefined;
  /*
   * MANUAL EDIT: Form 2555 lines 45 and 50 stay subtracted (Schedule 1 lines 8d and 24j):
   * neither line-6::b01 nor Pub. 925 (rental-activities::b09, ::b10) lists the
   * foreign exclusions among the items left out.
   */
  const income = sum(
    wagesWithoutAdoptionExclusion(form, info),
    ...FORM_1040_INCOME.map((line) => form[`form-1040.${line}`]),
    interestBeforeExclusion(form, info),
    ...SCHEDULE_1_INCOME.map((line) => form[`schedule-1.${line}`]),
    ...parts,
  );
  // Line 11 before Form 8815's exclusion: AGI "determined without regard to" section 135 (usc-26-2025::sec::s469::i-3-E).
  const adjustments =
    sum(
      educatorExpensesBeforeExclusion(info),
      ...SCHEDULE_1_ADJUSTMENTS.map((line) => form[`schedule-1.${line}`]),
    ) - sum(form["schedule-1.1.line.24f"]);
  return income - sold.ordinary - adjustments;
}
