/*
 * Part II (partnerships and S corporations), lines 27 to 32, and line 41.
 * Part III (estates and trusts) is in partIII.ts.
 * Hand-written (MANUAL EDIT): the bindings spread partIIBindings. The K-1
 * items come through the loss limits and routes in federal/passThrough/
 * (README.md there). One row or more per K-1, in fact order, four rows on each
 * copy of page 2 (spec.ts); a K-1 whose items have no route makes its amount
 * columns, the totals and line 41 unsupported, with a reason that names the
 * entity and the item type.
 */

import type { FormAccessor } from "../../defineForm.js";
import { isUnsupported, type LineAmount } from "../../lineAmount.js";
import { numberOrBlank, roundDollars, stepsOf, sum, sumOrBlank } from "../../money.js";
import { unsupported, type Unsupported } from "../../types.js";
import {
  fundInterestAllowed,
  hasScheduleEInterest,
  type InterestSplitInfo,
} from "../4952/onScheduleE.js";
import type { K1ActivityRef } from "../8582/activities.js";
import { line6Gap } from "../8582/magiGap.js";
import { needsForm7203 } from "../passThrough/basis.js";
import type { PassThroughEntity, PassThroughItem } from "../passThrough/items.js";
import { RENTAL_DESCRIPTION, type ItemType } from "../passThrough/itemTypes.js";
import { k1sOnForm6198, limitContextFrom } from "../passThrough/limits.js";
import {
  activityWithAmount,
  carriedPassiveLoss,
  isPassiveItem,
} from "../passThrough/passiveGroups.js";
import { isPubliclyTraded } from "../passThrough/publiclyTraded.js";
import {
  allowedWithRoute,
  itemsWithRoute,
  routeEntities,
  type RoutedEntity,
} from "../passThrough/routing.js";
import { remicsOnScheduleE } from "./excessInclusion.js";
import { line40ForLine41 } from "./farmRental.js";
import type { ScheduleEFilingInfo } from "./filingInfo.js";
import type { PartIBindings } from "./lines.js";
import { line37ForLine41, partIIIBindings, partIIIEntities, partIIIGap } from "./partIII.js";
import type { ScheduleE } from "./types.js";

type Form = FormAccessor<ScheduleE>;
type Info = ScheduleEFilingInfo;
type Fn = (form: Form, info: Info) => unknown;
/* What the K-1 rows read; other forms that report a K-1 gap pass the same slots. */
export type PassThroughInfo = InterestSplitInfo &
  Pick<ScheduleEFilingInfo, "passThroughEntities" | "filingStatus" | "passThroughLimitContext">;

const ROWS = ["a", "b", "c", "d"] as const;
type Row = (typeof ROWS)[number];

/* Line 28 column (b): "P" for a partnership, "S" for an S corporation. */
const ENTITY_TYPE_CODE = { "1065": "P", "8865": "P", "1120-S": "S" } as const;

/* Every K-1 on the return after the limits and routes, in fact order. */
function routedEntities(info: PassThroughInfo): RoutedEntity[] {
  return routeEntities(info.passThroughEntities ?? [], limitContextFrom(info));
}

/*
 * A partnership or S corporation K-1 with something for Part II or line 42: an
 * item with a route there, a loss carried from an earlier year (line 27), a
 * box of column (e) or (f) to check, or a trading fund's investment interest
 * (4952/onScheduleE.ts). One with a missing answer or an item the
 * engine does not route keeps its row, which shows the gap.
 *
 * DECISION (2026-12-23, by the author, schedule-e-4): a K-1 whose items all go
 * to other forms (a fund's interest, dividends and gains) has no line 28 row.
 * - Part II: "use Part II to report your share of the partnership or S
 *   corporation income (even if not received) or loss"
 *   (irs-1040se-inst-2025::sec::part-ii::b01).
 * - Line 28: enter the ordinary income or loss, and "each related item required
 *   to be reported on Schedule E" (irs-1040se-inst-2025::sec::line-28::b01);
 *   the K-1's instructions send the rest to other forms, as "Report interest
 *   income on Form 1040 or 1040-SR, line 2b"
 *   (irs-1065k1-inst-2025::sec::box-5-interest-income::b01).
 * The engine follows line 28, the text on what a row holds: such a K-1 has
 * nothing for one, and a row with no amount adds nothing to line 32.
 */
export function onPartII(routed: RoutedEntity): boolean {
  const { entity } = routed;
  if (entity.form === "1041") return false;
  return (
    routed.kind !== "routed" ||
    entity.holding === undefined ||
    itemsWithRoute(entity, "schedule_e_part_ii").length > 0 ||
    itemsWithRoute(entity, "schedule_e_line_42").length > 0 ||
    entity.priorYearItems.length > 0 ||
    carriedPassiveLoss(entity) > 0 ||
    needsForm7203(entity) ||
    k1sOnForm6198([entity], {}).length > 0
  );
}

/* The K-1s with a line 28 row, in fact order. */
const partIIK1s = (info: PassThroughInfo): RoutedEntity[] =>
  routedEntities(info).filter(
    (routed) => onPartII(routed) || hasScheduleEInterest(info, routed.entity.key),
  );

/* Part II is in use; line 32 is then a number once every K-1 is routed. */
export const hasPartII = (info: PassThroughInfo): boolean => partIIK1s(info).length > 0;

/*
 * The kind of a line 28 row. The K-1's ordinary income or loss is on its first
 * line, and "each related item ... stated separately on Schedule K-1" on a
 * separate line that follows it, described in column (a)
 * (irs-1040se-inst-2025::sec::line-28::b01): the rentals (boxes 2 and 3), a
 * partnership's guaranteed payments (boxes 4a to 4c), trading gain or loss, and
 * an amount that the entity's statement gives to its business (box 11, 13 or 20;
 * box 10, 12 or 17 of an S corporation).
 * A trading fund's investment interest is one more: Form 4952 line 8's part for
 * "the schedule where you report other expenses for that trade or business"
 * (irs-4952-form-2025::sec::part-iii-investment-interest-expense::b01). Losses carried from earlier
 * years and allowed now go "on a separate line" with "PYA" in column (a), never
 * netted against the current year
 * (irs-1040se-inst-2025::sec::losses-not-allowed-in-prior-years-due-to-the-basis::b01).
 */
type RowKind =
  | "ordinary"
  | "rental_real_estate"
  | "other_rental"
  | "guaranteed"
  | "trading"
  | "business_statement"
  | "investment_interest"
  | "pya";

const ROW_KIND_OF: Partial<Record<ItemType, RowKind>> = {
  ordinary_business_income: "ordinary",
  net_rental_real_estate_income: "rental_real_estate",
  other_net_rental_income: "other_rental",
  guaranteed_payment_services: "guaranteed",
  guaranteed_payment_capital: "guaranteed",
  guaranteed_payments_total: "guaranteed",
  trading_income: "trading",
};

/* An item's kind: an amount of the business that is not box 1 is on a line of its own. */
const kindOfItem = (item: PassThroughItem): RowKind | undefined =>
  item.type === "ordinary_business_income" && item.kind === "business"
    ? "business_statement"
    : ROW_KIND_OF[item.type];

/* The current-year kinds in line order; the first a K-1 has takes its first line. */
const CURRENT_KINDS: ReadonlyArray<RowKind> = [
  "ordinary",
  "rental_real_estate",
  "other_rental",
  "guaranteed",
  "trading",
  "business_statement",
  "investment_interest",
];

/* Column (a)'s description of a related item's line. */
const RELATED_DESCRIPTION: Partial<Record<RowKind, string>> = {
  rental_real_estate: RENTAL_DESCRIPTION.net_rental_real_estate_income,
  other_rental: RENTAL_DESCRIPTION.other_net_rental_income,
  guaranteed: "guaranteed payments",
  trading: "trading gain or loss",
  business_statement: "other business items",
  investment_interest: "investment interest",
};

interface PartIIRow {
  routed: RoutedEntity;
  kind: RowKind;
  /* The K-1's first line: it answers columns (e) and (f). */
  first: boolean;
}

/* A carried passive loss that Form 8582 does not report: an entire disposition releases it, or it is a publicly traded partnership's. */
const notOnForm8582 = (entity: PassThroughEntity, item: PassThroughItem) =>
  item.releasedByDisposition === true || isPubliclyTraded(entity);

/*
 * An allowed item on the "PYA" row: a basis loss carried from an earlier year,
 * nonpassive, in column (i)
 * (irs-1040se-inst-2025::sec::losses-not-allowed-in-prior-years-due-to-the-basis::b01);
 * and a carried passive loss not reported on Form 8582, in column (g)
 * (irs-1040se-inst-2025::sec::prior-year-unallowed-losses-from-a-passive::b01).
 * A passive basis loss, and a carried passive loss on Form 8582, are in the
 * activity's own row (irs-8582-inst-2025::sec::how-to-report-allowed-losses::b04).
 *
 * DECISION (2026-11-24): two official texts differ on the released loss.
 * - Schedule E instructions: "Enter on a separate line in column (g) of line
 *   28 your total prior-year unallowed losses not reported on Form 8582"
 *   (irs-1040se-inst-2025::sec::prior-year-unallowed-losses-from-a-passive::b01).
 * - Form 8582 instructions, the entire disposition example: the current loss
 *   and the prior-year loss together in the nonpassive column (i)
 *   (irs-8582-inst-2025::sec::reporting-an-entire-disposition-on-form-4797-or::b03).
 * The engine follows the Schedule E instructions: a form's own instructions
 * decide how that form prints. Line 32 and line 41 are the same either way.
 */
function onPriorYearRow(entity: PassThroughEntity, item: PassThroughItem): boolean {
  if (item.fromPriorYear !== true) return false;
  if (item.passiveCarryover === true) return notOnForm8582(entity, item);
  return !isPassiveItem(entity, item);
}

const GUARANTEED_PARTS: ReadonlyArray<string> = [
  "guaranteed_payment_services",
  "guaranteed_payment_capital",
];

/*
 * Box 4c is the total of boxes 4a and 4b
 * (irs-1065k1-inst-2025::sec::box-4c-total-guaranteed-payments::b01): only the
 * part of it above them is more income (a K-1 that prints the total alone).
 */
export function guaranteedPaymentsOnce(items: PassThroughItem[]): PassThroughItem[] {
  const parts = sum(
    ...items.filter((item) => GUARANTEED_PARTS.includes(item.type)).map((item) => item.amount),
  );
  return items.map((item) =>
    item.type === "guaranteed_payments_total"
      ? { ...item, amount: Math.max(0, (item.amount ?? 0) - parts) }
      : item,
  );
}

/* The row an item goes on: its kind, or the PYA row. */
const rowKindOf = (entity: PassThroughEntity, item: PassThroughItem): RowKind =>
  onPriorYearRow(entity, item) ? "pya" : (kindOfItem(item) ?? "ordinary");

/* The allowed Part II items of one kind of row. */
const partIIItems = (routed: RoutedEntity, kind: RowKind) =>
  guaranteedPaymentsOnce(allowedWithRoute(routed, "schedule_e_part_ii")).filter(
    (item) => rowKindOf(routed.entity, item) === kind,
  );

const priorYearLoss = (routed: RoutedEntity) =>
  roundDollars(sumOrBlank(...partIIItems(routed, "pya").map((item) => item.amount)));

/*
 * The current-year kinds a K-1 has, in line order; one line at least. They come
 * from its items, its carried basis losses, and the items the limits allow that
 * go on a line of their kind: a passive loss the at-risk limit carried from an
 * earlier year is "a deduction allocable to such activity" this year
 * (usc-26-2025::sec::s465::a), on the activity's own line, though the K-1 may
 * print no item of that kind (atRisk.ts adds it at the at-risk stage). A trading
 * fund's investment interest comes from Form 4952.
 */
function currentKinds(info: PassThroughInfo, routed: RoutedEntity): RowKind[] {
  const { entity } = routed;
  const allowed = allowedWithRoute(routed, "schedule_e_part_ii");
  const ownLine = allowed.filter((item) => !onPriorYearRow(entity, item));
  const present = new Set(
    [...entity.items, ...entity.priorYearItems, ...ownLine]
      .filter((item) => (item.amount ?? 0) !== 0)
      .map(kindOfItem)
      .filter((kind) => kind !== undefined),
  );
  if (hasScheduleEInterest(info, entity.key)) present.add("investment_interest");
  const kinds = CURRENT_KINDS.filter((kind) => present.has(kind));
  return kinds.length > 0 ? kinds : ["ordinary"];
}

/* The rows in order: each K-1's first line, its related items' lines, then its PYA row. */
function partIIRows(info: PassThroughInfo): PartIIRow[] {
  return partIIK1s(info).flatMap((routed) => {
    const pya = (priorYearLoss(routed) ?? 0) !== 0;
    const kinds: RowKind[] = [...currentKinds(info, routed), ...(pya ? (["pya"] as const) : [])];
    return kinds.map((kind, index) => ({ routed, kind, first: index === 0 }));
  });
}

/*
 * The copies of page 2 that the rows need: "attach a continuation sheet using
 * the same format as shown in Part II or III. However, be sure to complete the
 * 'Totals' columns" (irs-1040se-inst-2025::sec::parts-ii-and-iii::b01). Copy n
 * holds rows 4n + 1 to 4n + 4; lines 27 and 29a to 32 are on the first copy only
 * and take every row.
 */
export const partIICopies = (info: PassThroughInfo): number =>
  stepsOf(partIIRows(info).length, ROWS.length);

const rowAt = (info: Info, row: Row): PartIIRow | undefined =>
  partIIRows(info)[(info.scheduleECopyIndex ?? 0) * ROWS.length + ROWS.indexOf(row)];

/*
 * The line 28 row that holds one passive activity of a K-1, for Form 8582's
 * second column ("Sch E, line 28A", irs-8582-inst-2025::sec::part-vi::b01); a
 * row on a later copy adds the sheet, since each sheet has a row A.
 */
export function passiveActivityLine(info: PassThroughInfo, activity: K1ActivityRef): string {
  const index = partIIRows(info).findIndex(({ routed, kind }) => {
    const { entity } = routed;
    if (entity.key !== activity.key || kind === "pya") return false;
    // A carried loss allowed this year is on its activity's line too (currentKinds).
    return [...entity.items, ...allowedWithRoute(routed, "schedule_e_part_ii")].some(
      (item) => activityWithAmount(item) === activity.type && rowKindOf(entity, item) === kind,
    );
  });
  if (index < 0) return "28";
  const slot = index % ROWS.length;
  const sheet = (index - slot) / ROWS.length + 1;
  return `28${ROWS[slot].toUpperCase()}${sheet > 1 ? `, sheet ${sheet}` : ""}`;
}

/* Every reason the return is incomplete because of a K-1, in order; empty when there is none. */
export function passThroughGaps(info: PassThroughInfo): string[] {
  return routedEntities(info).flatMap((routed) =>
    routed.kind === "unsupported" ? routed.reasons : [],
  );
}

const gapOf = (routed: RoutedEntity): Unsupported | undefined =>
  routed.kind === "unsupported" ? unsupported(routed.reasons.join(" ")) : undefined;

/* What a column holds for a routed row; only a trading fund's interest reads the form. */
type Column = (row: PartIIRow, form: Form, info: Info) => unknown;

/*
 * An amount column of a row: blank with no K-1 in the row, the gap when the
 * K-1 is unsupported, blank while it waits, else the routed amount.
 */
function amountColumn(read: Column, row: Row): Fn {
  return (form, info) => {
    const current = rowAt(info, row);
    if (!current) return undefined;
    if (current.routed.kind !== "routed") return gapOf(current.routed);
    return read(current, form, info);
  };
}

/*
 * One column of a row: the row's allowed Part II items that are passive or
 * not, and income or loss, added up; a loss as a positive amount. Blank with none.
 */
function columnAmount(
  { routed, kind }: PartIIRow,
  passive: boolean,
  income: boolean,
): number | undefined {
  const amounts = partIIItems(routed, kind)
    .filter((item) => isPassiveItem(routed.entity, item) === passive)
    .map((item) => item.amount ?? 0)
    .filter((amount) => (income ? amount > 0 : amount < 0));
  const total = roundDollars(sumOrBlank(...amounts));
  if (total === undefined || total === 0) return undefined;
  return income ? total : -total;
}

/* The part of Form 4952 line 8 on a trading fund's interest row: its gap, or blank while it waits. */
const interestAmount = ({ routed }: PartIIRow, form: Form, info: Info): LineAmount =>
  fundInterestAllowed((fieldId) => form[fieldId], info, routed.entity.key);

/*
 * Column (k): nonpassive income, box 1 of an owner who materially participated
 * and a partner's guaranteed payments (irs-1065k1-inst-2025::sec::box-4a-guaranteed-payments-for-services::b01,
 * ::box-4b-guaranteed-payments-for-capital::b01); column (i): a nonpassive loss
 * the limits allow (irs-1120sk1-inst-2025::sec::income-loss::b01, report box 1
 * "in column (i) or (k)"); a PYA row's column (i) is the carried basis loss
 * allowed now. Column (h): passive income; column (g): the passive loss Form
 * 8582 allows, the carried passive loss included
 * (irs-1065k1-inst-2025::sec::income-loss::b01, ::b02;
 * irs-8582-inst-2025::sec::how-to-report-allowed-losses::b04), or, for an
 * entire disposition off Form 8582, this year's passive loss in full (the
 * applicable column, irs-1040se-inst-2025::sec::line-28::b01) and the carried
 * one on its PYA row. Column (i) also takes a trading fund's investment
 * interest, which is not passive. Column (j), section 179, has no route: a K-1 with it is
 * unsupported.
 */
const nonpassiveIncome: Column = (row) => columnAmount(row, false, true);
const nonpassiveLoss: Column = (row, form, info) =>
  row.kind === "investment_interest"
    ? interestAmount(row, form, info) || undefined
    : columnAmount(row, false, false);
const passiveIncome: Column = (row) => columnAmount(row, true, true);
const passiveLoss: Column = (row) => columnAmount(row, true, false);
const noRouteYet: Column = () => undefined;

/*
 * Column (e) is checked for a loss, a distribution, a sale of stock or a loan
 * repayment from an S corporation, with the basis computation attached
 * (irs-1040se-inst-2025::sec::line-28::b03): when Form 7203 files for it
 * (needsForm7203). Column (f) is checked for an activity subject to the
 * at-risk rules, with Form 6198 figuring the deductible loss
 * (::special-rules-that-limit-losses::b03): when Form 6198 files for the K-1
 * (k1sOnForm6198). A PYA row and a related item's line leave both to the K-1's
 * first line.
 */
const basisComputation: Column = ({ routed, first }) =>
  first ? needsForm7203(routed.entity) : undefined;
const notAtRisk: Column = ({ routed, first }) =>
  first ? k1sOnForm6198([routed.entity], {}).length > 0 : undefined;

/* Column (a): the K-1's name; a related item's line adds its description; a PYA row starts with "PYA". */
function rowName({ routed, kind, first }: PartIIRow): string {
  const { name } = routed.entity;
  if (kind === "pya") return `PYA ${name}`;
  const description = first ? undefined : RELATED_DESCRIPTION[kind];
  return description ? `${name}, ${description}` : name;
}

function rowBindings(row: Row): Record<string, Fn> {
  const entity = (info: Info) => rowAt(info, row)?.routed.entity;
  const prefix = `1.line.28_row_${row}`;
  return {
    [`${prefix}_col_a_name`]: (_, info) => {
      const current = rowAt(info, row);
      return current && rowName(current);
    },
    [`${prefix}_col_b_entity_type`]: (_, info) => {
      const form = entity(info)?.form;
      return form === undefined || form === "1041" ? undefined : ENTITY_TYPE_CODE[form];
    },
    [`${prefix}_col_c_foreign_partnership`]: (_, info) => {
      const k1 = entity(info)?.k1;
      // Schedule K-1 (Form 8865) is a foreign partnership's by definition.
      if (k1?.form === "8865") return true;
      return k1?.form === "1065" ? k1.foreignPartnership : undefined;
    },
    [`${prefix}_col_d_ein`]: (_, info) => entity(info)?.ein,
    [`${prefix}_col_e_basis_computation_required`]: amountColumn(basisComputation, row),
    [`${prefix}_col_f_amount_not_at_risk`]: amountColumn(notAtRisk, row),
    [`${prefix}_col_g_passive_loss_allowed`]: amountColumn(passiveLoss, row),
    [`${prefix}_col_h_passive_income`]: amountColumn(passiveIncome, row),
    [`${prefix}_col_i_nonpassive_loss_allowed`]: amountColumn(nonpassiveLoss, row),
    [`${prefix}_col_j_section_179_deduction`]: amountColumn(noRouteYet, row),
    [`${prefix}_col_k_nonpassive_income`]: amountColumn(nonpassiveIncome, row),
  };
}

/* What Form 4952 allows on each trading fund's interest row. */
const interestRows = (form: Form, info: Info): LineAmount[] =>
  partIIRows(info)
    .filter((row) => row.kind === "investment_interest")
    .map((row) => interestAmount(row, form, info));

/*
 * The Part II gap, or undefined. Waiting rows leave the totals blank
 * (partIIReady); a K-1 that is unsupported makes them unsupported, and so does
 * a gap in a trading fund's interest.
 */
function partIIGap(form: Form, info: Info): Unsupported | undefined {
  const gaps = partIIK1s(info).flatMap((routed) =>
    routed.kind === "unsupported" ? routed.reasons : [],
  );
  if (gaps.length > 0) return unsupported(gaps.join(" "));
  return interestRows(form, info).find(isUnsupported);
}

/* Every Part II row is routed and has its amount: the totals can be added. */
function partIIReady(form: Form, info: Info): boolean {
  const k1s = partIIK1s(info);
  const routed = k1s.length > 0 && k1s.every((each) => each.kind === "routed");
  return routed && !interestRows(form, info).includes(undefined);
}

/* Lines 29a and 29b: one column over every row on every copy, once every row is routed. */
function columnTotal(read: Column): Fn {
  return (form, info) => {
    const gap = partIIGap(form, info);
    if (gap) return gap;
    if (!partIIReady(form, info)) return undefined;
    return sumOrBlank(...partIIRows(info).map((row) => read(row, form, info)));
  };
}

/*
 * Line 27 (irs-1040se-inst-2025::sec::line-27::b01): "Yes" when the return
 * reports a loss not allowed in a prior year because of the at-risk or basis
 * limits, or a prior-year unallowed passive loss, or unreimbursed partnership
 * expenses. The form asks about a passive loss only "if that loss wasn't
 * reported on Form 8582": an allowed basis loss from an earlier year makes it
 * Yes, and so does a carried passive loss that is not on it
 * (irs-1040se-inst-2025::sec::prior-year-unallowed-losses-from-a-passive::b01).
 */
function priorYearLossAllowed(info: Info): boolean {
  const reported = (entity: PassThroughEntity, item: PassThroughItem) =>
    item.fromPriorYear === true && (item.passiveCarryover !== true || notOnForm8582(entity, item));
  return routedEntities(info).some(
    (routed) =>
      routed.entity.form !== "1041" &&
      routed.kind === "routed" &&
      routed.allowed.some((item) => reported(routed.entity, item)),
  );
}

function line27(yes: boolean): Fn {
  return (form, info) => {
    if (!hasPartII(info)) return undefined;
    const gap = partIIGap(form, info);
    if (gap) return gap;
    return partIIReady(form, info) ? priorYearLossAllowed(info) === yes : undefined;
  };
}

/*
 * Line 41: lines 26, 32, 37, 39 and 40. MANUAL EDIT: a K-1 with an item that
 * has no route makes it unsupported, with every reason; Part I waits on line 26
 * only when Part I is in use, Part II on line 32 and Part III on line 37 only
 * when they have a row, Part IV on line 39 only with a REMIC (partIV.ts), and
 * line 40 only when Form 4835 files with a farm rental. Any K-1 gap is reported
 * here, a trust K-1's too.
 */
function line41(form: Form, info: Info): number | Unsupported | undefined {
  const gaps = passThroughGaps(info);
  if (gaps.length > 0) return unsupported(gaps.join(" "));
  const partIII = partIIIGap(info);
  if (partIII) return partIII;
  // Line 26 is Form 8582 line 6's gap (8582/magiGap.ts): line 41 shows it too.
  const magiGap = info.partIInUse ? line6Gap((fieldId) => form[fieldId], info) : undefined;
  if (magiGap) return magiGap;
  // MANUAL EDIT: line 40, Form 4835 (farmRental.ts): its gap, or wait while it waits.
  const line40 = line40ForLine41(form, info);
  if (typeof line40 === "object") return line40;
  if (line40 === "waits") return undefined;
  const line26 = numberOrBlank(form["0.line.26_total_income_or_loss"]);
  const line32 = numberOrBlank(form["1.line.32_total_partnership_s_corp_income"]);
  const line37 = line37ForLine41(form, info);
  const partII = hasPartII(info);
  const hasPartIII = partIIIEntities(info).length > 0;
  const line39 = numberOrBlank(form["1.line.39_remic_income_combined"]);
  const hasPartIV = remicsOnScheduleE(info).length > 0;
  if (info.partIInUse && line26 === undefined) return undefined;
  if (partII && line32 === undefined) return undefined;
  if (hasPartIII && line37 === undefined) return undefined;
  if (hasPartIV && line39 === undefined) return undefined;
  const anyPart = info.partIInUse || partII || hasPartIII || hasPartIV;
  if (!anyPart && line40 === undefined) return undefined;
  return sum(line26, line32, line37, line39, line40);
}

export function partIIBindings(): PartIBindings {
  const out: Record<string, Fn> = {
    "1.line.27_yes": line27(true),
    "1.line.27_no": line27(false),
    ...rowBindings("a"),
    ...rowBindings("b"),
    ...rowBindings("c"),
    ...rowBindings("d"),
    "1.line.29a_totals_col_h": columnTotal(passiveIncome),
    "1.line.29a_totals_col_k": columnTotal(nonpassiveIncome),
    "1.line.29b_totals_col_g": columnTotal(passiveLoss),
    "1.line.29b_totals_col_i": columnTotal(nonpassiveLoss),
    "1.line.29b_totals_col_j": columnTotal(noRouteYet),
    // Line 30: the income columns of line 29a.
    "1.line.30_add_income_columns": (form, info) =>
      partIIGap(form, info) ??
      (partIIReady(form, info)
        ? sumOrBlank(form["1.line.29a_totals_col_h"], form["1.line.29a_totals_col_k"])
        : undefined),
    // Line 31: the loss columns of line 29b, a positive amount.
    "1.line.31_add_loss_columns": (form, info) =>
      partIIGap(form, info) ??
      (partIIReady(form, info)
        ? sumOrBlank(
            form["1.line.29b_totals_col_g"],
            form["1.line.29b_totals_col_i"],
            form["1.line.29b_totals_col_j"],
          )
        : undefined),
    // Line 32: line 30 less line 31; 0 when both are blank.
    "1.line.32_total_partnership_s_corp_income": (form, info) =>
      partIIGap(form, info) ??
      (partIIReady(form, info)
        ? sum(form["1.line.30_add_income_columns"]) - sum(form["1.line.31_add_loss_columns"])
        : undefined),
    // MANUAL EDIT: Part III, lines 33–37 (partIII.ts).
    ...partIIIBindings(),
    "1.line.41_total_income_or_loss": line41,
  };
  return out as PartIBindings;
}
