/*
 * The facts a K-1 waits on before its first loss limit (limits.ts): an amount
 * the K-1 prints only as "STMT", what its statement says an amount is, the
 * activity of a section 1231 amount, the recorded sale of an interest the
 * owner disposed of, and a recorded sale that may be that one a second time. Each would otherwise be read as 0, left out or guessed,
 * with no question to the owner.
 */

import type { K1Form } from "../../facts/kinds/scheduleK1.js";
import { roundDollars } from "../../money.js";
import { section1231KindMissing } from "./activityType.js";
import type { PassThroughEntity, PassThroughItem } from "./items.js";
import { routeOf, type Route } from "./routes.js";
import { kindMissing } from "./statementItems.js";
import { unrecaptured1250Unplaced } from "./unrecaptured1250.js";

/*
 * The routes that do not read the K-1's amount, or that report a missing one
 * themselves: a statement's own fields (qbi), nothing (no_line), the Form 7203
 * answers (basisAnswers.ts), the gaps of Forms 3800 and 8990, and the owner's
 * health plan fact (schedule_1_line_17).
 */
const NO_AMOUNT_READ: ReadonlyArray<Route> = [
  "qbi",
  "no_line",
  "form_7203",
  "form_3800",
  "form_8990",
  "schedule_1_line_17",
];

/*
 * Routes that read an amount of a trust only. A partnership's or an S
 * corporation's net investment income statement is a gap whatever its amount
 * (8960/modifications.ts), and its investment income and expenses matter only
 * to an owner with investment interest to deduct: Form 4952 asks for them
 * while it files (4952/k1Items.ts).
 */
const TRUST_ONLY: ReadonlyArray<Route> = [
  "form_8960_line_7",
  "form_4952_line_4a",
  "form_4952_line_5",
];

const readsAmount = (form: K1Form, route: Route) =>
  TRUST_ONLY.includes(route) ? form === "1041" : !NO_AMOUNT_READ.includes(route);

/* AMT items that are a gap on Form 6251 whatever their amount: codes D, E and F (6251/k1AmtItems.ts). */
const AMT_STATEMENT_ITEMS = [
  "oil_gas_geothermal_gross_income",
  "oil_gas_geothermal_deductions",
  "other",
];
const isAmtStatementItem = ({ type, detail }: PassThroughItem) =>
  type === "amt_item" && AMT_STATEMENT_ITEMS.includes(detail ?? "");

/*
 * An item with no amount whose line needs one: "enter 'STMT' in the dollar
 * amount entry space to indicate the information is provided on an attached
 * statement" (irs-1120sk1-inst-2025::sec::specific-instructions::b03,
 * irs-1065k1-inst-2025::sec::part-iii::b04,
 * irs-1041k1-inst-2025::sec::part-iii-beneficiary-s-share-of-current-year::b02).
 * The K-1 fact is asked again for the statement's amount. An item with no
 * route is a gap that names it (routing.ts).
 */
export function amountMissing(form: K1Form, item: PassThroughItem): boolean {
  const route = routeOf(form, item.type);
  return (
    item.amount === undefined &&
    route !== undefined &&
    readsAmount(form, route) &&
    !isAmtStatementItem(item)
  );
}

/*
 * The owner disposed of the interest, and the gain or loss is not on the
 * return: "All the net income and losses are reported on the forms and
 * schedules normally used"
 * (irs-8582-inst-2025::sec::reporting-an-entire-disposition-on-form-4797-or::b01),
 * the sale on Form 8949. The holding's gain decides only what the limits
 * release, so it must be the gain of the recorded sales the holding names.
 * A gift needs no row, but a break-even sale still needs every row it named.
 * After an entire disposition a partner and a shareholder are
 * asked for the gain, but not a shareholder whose stock went to a spouse (no
 * gain, usc-26-2025::sec::s1041::a); a beneficiary's holding of a trust that
 * ended has none. A sale paid for over time is a gap (limits.ts), whatever its gain.
 */
export function saleMissing(entity: PassThroughEntity): boolean {
  const holding = entity.holding;
  const gain = roundDollars(holding?.gainOnDisposition);
  if (gain !== undefined) {
    const named = (holding?.dispositionSaleKeys?.length ?? 0) > 0;
    return (named || gain !== 0) && roundDollars(entity.dispositionSaleGain) !== gain;
  }
  if (holding?.disposedOfEntirely !== true || holding.paidOverTime === true) return false;
  return entity.form !== "1041" && holding.disposedToSpouse !== true;
}

/*
 * The K-1 does not say an amount, what one of its statement's amounts is
 * (statementItems.ts), which activity a section 1231 amount is from (activityType.ts),
 * or what an unrecaptured section 1250 gain is from (unrecaptured1250.ts).
 */
const statementUnread = (entity: PassThroughEntity): boolean =>
  entity.items.some((item) => amountMissing(entity.form, item) || kindMissing(entity.form, item)) ||
  section1231KindMissing(entity) ||
  unrecaptured1250Unplaced(entity).length > 0;

/*
 * The statement calls a line trading, and the owner has not said that the
 * entity is a trader, or has said that it is not: the line would then be
 * nonpassive and the same business's box 1 passive (businessIsPassive).
 */
const traderUnsettled = ({ form, items, holding }: PassThroughEntity): boolean =>
  form !== "1041" &&
  holding?.tradesFinancialInstruments !== true &&
  items.some((item) => item.kind === "trading");

/* Section 1061 information next to a long-term gain, or to a sale of the interest: it can matter to an owner who got the interest for services (routing.ts). */
export function carriedInterestInformation(entity: PassThroughEntity): PassThroughItem | undefined {
  const { items, holding } = entity;
  const hasGain = items.some(
    ({ type, amount }) => type === "net_long_term_capital_gain" && (amount ?? 1) > 0,
  );
  return hasGain || holding?.disposedOfEntirely === true
    ? items.find((item) => item.detail === "section_1061")
    : undefined;
}

const servicesUnanswered = (entity: PassThroughEntity): boolean =>
  carriedInterestInformation(entity) !== undefined &&
  entity.holding?.receivedForServices === undefined;

/* A recorded sale may be the one that the owner told of, or a sale that nobody told of (brokerSales.ts). */
const saleUnplaced = ({ possibleSales = [] }: PassThroughEntity): boolean =>
  possibleSales.length > 0;

/* The K-1's open facts, each once: the K-1 for its statement, the holding for the owner's answers. */
export function openFactsOf(entity: PassThroughEntity): string[] {
  return [
    ...(statementUnread(entity) ? [entity.key] : []),
    ...([saleMissing, saleUnplaced, traderUnsettled, servicesUnanswered].some((open) =>
      open(entity),
    )
      ? [entity.holdingKey]
      : []),
  ];
}
