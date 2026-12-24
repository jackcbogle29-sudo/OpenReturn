/*
 * The investment income a K-1 states for Form 4952 line 4a: code A of box 20
 * (Form 1065) or box 17 (Form 1120-S), "Report this amount on Form 4952, line
 * 4a" (irs-1065k1-inst-2025::sec::box-20-other-information::b01,
 * irs-1120sk1-inst-2025::sec::box-17-other-information::b01), and a trust's
 * box 14 code E (Schedule K-1 (Form 1041) 2025, page 2): "Also include net
 * investment income from an estate or a trust"
 * (irs-4952-form-2025::sec::part-ii-net-investment-income::b01). FTB 3526 line
 * 4a names the same income (ca-3526-inst-2025::sec::line-4a::b01).
 *
 * DECISION (2026-12-23, by the author, passThrough-6): line 4a already holds the
 * K-1's own interest and ordinary dividends (Form 1040 lines 2b and 3b), its
 * royalties (Schedule E Part I), its other ordinary portfolio income (Schedule 1 line
 * 8z) and a trust's box 5, and the stated amount repeats them.
 * - Text A: "Report this amount on Form 4952, line 4a"
 *   (irs-1065k1-inst-2025::sec::box-20-other-information::b01).
 * - Text B: line 4a is "Gross income from property held for investment ... from
 *   interest, ordinary dividends ..., annuities, and royalties. Include
 *   investment income reported to you on Schedule K-1"
 *   (irs-4952-form-2025::sec::part-ii-net-investment-income::b01).
 * The engine adds only the part of the stated amount above them, so each dollar
 * counts once. The same goes for a publicly traded partnership's net gain, which
 * line 4a has by itself (ptpInvestmentIncome.ts; QUESTIONS.md item 58), and for the
 * gains that line 4d has: "Don't include on line 4a any net gain from the
 * disposition of property held for investment" (::b02). Code A holds what is on
 * lines 5, 6, 7 and 11
 * (ca-565-sched-k1-inst-2025::sec::line-20a-and-line-20b-investment-income-and-investment-expenses::b01),
 * so a gain in box 11 may be in it. No text says what code E holds, so every gain and
 * all business or rental income of the trust comes off it. Line 4a can then be too
 * low, never too high. A smaller
 * stated amount takes nothing off: expenses are line 5's, not line 4a's
 * (QUESTIONS.md, "Box 14 code E").
 */

import { atLeast, sum } from "../../money.js";
import type { ResolverInputs } from "../../resolverInputs.js";
import type { PassThroughEntity, PassThroughItem } from "./items.js";
import type { ItemType } from "./itemTypes.js";
import { ptpNetIncome } from "./ptpInvestmentIncome.js";
import { receivedAmounts, receivedOnReturn, type Receipt } from "./receipts.js";
import { tradingItemsOf } from "./tradingResults.js";

/*
 * The items line 4a takes by themselves. The last is a trust's box 5 (Schedule E Part III),
 * and the ordinary income that a fund's statement names (Schedule 1 line 8z): portfolio
 * income is from "property held for investment" (usc-26-2025::sec::s163::d-5), and code A
 * may hold it or not.
 */
const ON_LINE_4A: ReadonlyArray<ItemType> = [
  "interest",
  "ordinary_dividends",
  "royalties",
  "other_portfolio_income",
];

const totalOf = (items: ReadonlyArray<PassThroughItem>) => sum(...items.map((item) => item.amount));

const onLine4a = ({ items }: PassThroughEntity): number =>
  totalOf(items.filter((item) => ON_LINE_4A.includes(item.type)));

const gainsOf = (items: ReadonlyArray<PassThroughItem>) =>
  sum(...items.map((item) => atLeast(0, item.amount)));

const GAINS: ReadonlyArray<ItemType> = [
  "section_1256_gain",
  "net_short_term_capital_gain",
  "net_long_term_capital_gain",
];

/* A trust's gains, and its income that is not from property held for investment. */
const NOT_LINE_4A_OF_A_TRUST: ReadonlyArray<ItemType> = [
  ...GAINS,
  "ordinary_business_income",
  "net_rental_real_estate_income",
  "other_net_rental_income",
];

/* "Other income (loss)", line 11 of Schedule K (line 10 of an S corporation's): boxes 8 and 9a are not in code A. */
const isOtherIncome = ({ box }: PassThroughItem, { form }: PassThroughEntity) =>
  box === (form === "1120-S" ? "10" : "11");

/*
 * What the stated amount may hold besides line 4a's own income, each above 0: a
 * trading fund's gains (tradingResults.ts), the gains in box 11, and a trust's.
 */
function notOnLine4a(entity: PassThroughEntity): number {
  if (entity.form === "1041") {
    return gainsOf(entity.items.filter(({ type }) => NOT_LINE_4A_OF_A_TRUST.includes(type)));
  }
  const inBox11 = entity.items.filter(
    (item) => GAINS.includes(item.type) && isOtherIncome(item, entity),
  );
  return gainsOf([...tradingItemsOf(entity), ...inBox11]);
}

/*
 * One amount for each K-1 that states its investment income: the part above the
 * boxes on line 4a. One printed "STMT" waits: only a form that reads this asks for it.
 */
export function investmentIncomeAboveBoxes(inputs: ResolverInputs): Receipt {
  const receipt = receivedOnReturn(inputs, "form_4952_line_4a");
  if (receipt.kind !== "received") return receipt;
  const unread = receipt.items.filter(({ item }) => item.amount === undefined);
  if (unread.length > 0) {
    return { kind: "waiting", factKeys: [...new Set(unread.map(({ entity }) => entity.key))] };
  }
  const entities = [...new Set(receipt.items.map(({ entity }) => entity))];
  const netGains = receivedAmounts(ptpNetIncome(inputs));
  const items = entities.map((entity) => {
    const stated = receipt.items.filter((each) => each.entity === entity).map(({ item }) => item);
    const netGain = netGains.filter((each) => each.entity.key === entity.key);
    const elsewhere = sum(
      onLine4a(entity),
      notOnLine4a(entity),
      totalOf(netGain.map(({ item }) => item)),
    );
    const amount = atLeast(0, sum(totalOf(stated), -elsewhere));
    return { entity, item: { ...stated[0], amount } };
  });
  return { kind: "received", items };
}
