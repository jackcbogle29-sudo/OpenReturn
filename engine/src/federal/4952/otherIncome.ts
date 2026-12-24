/*
 * Form 4952 line 4a besides interest and ordinary dividends, and line 5's part
 * that the return figures. irs-4952-form-2025::sec::part-ii-net-investment-income::b01:
 * "Gross income from property held for investment includes income, unless
 * derived in the ordinary course of a trade or business, from interest,
 * ordinary dividends ..., annuities, and royalties. ... Also include net
 * investment income from an estate or a trust." Interest and ordinary dividends
 * are Form 1040 lines 2b and 3b (bindings.ts); this file adds portfolio
 * royalties and their expenses, other ordinary portfolio income (a trust's box 5, and
 * a fund's on Schedule 1 line 8z), the rest of the investment income a K-1 states (passThrough/investmentIncome.ts), and the
 * net income of a publicly traded partnership (passThrough/ptpInvestmentIncome.ts).
 * California's FTB 3526 has its own copy of these rules (state/ca/3526/income.ts).
 */

import { rentalsOnReturn, type RentalFactValue } from "../../facts/index.js";
import type { LineAmount } from "../../lineAmount.js";
import { roundDollars, sum } from "../../money.js";
import { filingStatusOf, type ResolverInputs } from "../../resolverInputs.js";
import { unsupported } from "../../types.js";
import { investmentIncomeAboveBoxes } from "../passThrough/investmentIncome.js";
import { ptpNetIncome } from "../passThrough/ptpInvestmentIncome.js";
import { receivedOnReturn, type Receipt } from "../passThrough/receipts.js";
import {
  k1RoyaltiesOnReturn,
  k1RoyaltyExpenses,
  type K1RoyaltyProperty,
} from "../passThrough/royalties.js";
import { spousePropertiesOnReturn } from "../rentals/passive.js";
import { k1AmountsGap, netIncomeOrLoss, rentalDepreciationGap } from "../schedule-e/lines.js";

/* An amount, or the fact keys it waits on, or why the engine cannot figure it. */
export interface Figured {
  amount?: number;
  waitsOn: string[];
  gap?: string;
}

const known = (amount: number): Figured => ({ amount, waitsOn: [] });

/* Each part added: the first gap wins, then any wait. */
function addFigured(...parts: Figured[]): Figured {
  const gap = parts.find((part) => part.gap !== undefined)?.gap;
  if (gap !== undefined) return { waitsOn: [], gap };
  const waitsOn = parts.flatMap((part) => part.waitsOn);
  if (waitsOn.length > 0 || parts.some((part) => part.amount === undefined)) return { waitsOn };
  return known(sum(...parts.map((part) => part.amount)));
}

/* A Figured amount as a line part: the gap, a blank while it waits, or the amount. */
export function figuredPart(figured: Figured | undefined): LineAmount {
  if (figured === undefined) return 0;
  if (figured.gap !== undefined) return unsupported(figured.gap);
  return figured.waitsOn.length > 0 ? undefined : figured.amount;
}

type Property = { key: string; value: RentalFactValue };

/* The royalty properties of this return (Schedule E Part I, type 6). */
function royaltyProperties(inputs: ResolverInputs): Property[] {
  const joint = spousePropertiesOnReturn(filingStatusOf(inputs));
  return rentalsOnReturn(inputs.facts, joint).properties.filter(
    ({ value }) => value.propertyType === "royalties",
  );
}

/* A K-1's royalty column on line 4a, gross (passThrough/royalties.ts). */
function k1RoyaltyIncome({ value }: K1RoyaltyProperty): Figured {
  if (value.k1Hold?.kind === "waits") return { waitsOn: value.k1Hold.factKeys };
  const gap = k1AmountsGap(value);
  return gap === undefined ? known(sum(value.royaltiesReceived)) : { waitsOn: [], gap };
}

/*
 * A royalty is portfolio income unless it is from a trade or business
 * (royaltyActivity passive or nonpassive): only a portfolio royalty is property
 * held for investment (irs-4952-form-2025::sec::specific-instructions::b02:
 * "property that produces income, not derived in the ordinary course of a
 * trade or business, from ... royalties"; "it doesn't include an interest in a
 * passive activity"). The royalty waits on its answer.
 */
function royaltyIncome({ key, value }: Property): Figured {
  if (value.royaltyActivity === undefined) return { waitsOn: [key] };
  if (value.royaltyActivity !== "portfolio") return known(0);
  return known(sum(roundDollars(value.royaltiesReceived)));
}

/*
 * Line 5: "allowed deductions, other than interest expense, directly connected
 * with the production of investment income. For example, depreciation or
 * depletion" (irs-4952-form-2025::sec::line-5::b01): a portfolio royalty's
 * Schedule E expenses (line 20), its income less its net.
 */
function royaltyExpenses({ key, value }: Property): Figured {
  if (value.royaltyActivity === undefined) return { waitsOn: [key] };
  if (value.royaltyActivity !== "portfolio") return known(0);
  const gap = rentalDepreciationGap(value);
  if (gap !== undefined) return { waitsOn: [], gap };
  const net = netIncomeOrLoss(value);
  if (net === undefined) return { waitsOn: [key] };
  return known(sum(roundDollars(value.rentsReceived), roundDollars(value.royaltiesReceived)) - net);
}

/* A trust's box 5, other portfolio and nonbusiness income: Schedule E Part III items of that type. */
const TRUST_PORTFOLIO_TYPE = "other_portfolio_income";

/* What the K-1s send to one route, as a Figured amount; a filter keeps some item types. */
function fromReceipt(receipt: Receipt, keep: (type: string) => boolean = () => true): Figured {
  if (receipt.kind === "unsupported") return { waitsOn: [], gap: receipt.reason };
  if (receipt.kind === "waiting") return { waitsOn: receipt.factKeys };
  const items = receipt.items.filter(({ item }) => keep(item.type));
  return known(sum(...items.map(({ item }) => item.amount ?? 0)));
}

/* Line 4a's portfolio royalties, other portfolio income, stated investment income and publicly traded partnerships' net income. */
export const otherInvestmentIncome = (inputs: ResolverInputs): Figured =>
  addFigured(
    known(0),
    ...royaltyProperties(inputs).map(royaltyIncome),
    ...k1RoyaltiesOnReturn(inputs).map(k1RoyaltyIncome),
    fromReceipt(
      receivedOnReturn(inputs, "schedule_e_part_iii"),
      (type) => type === TRUST_PORTFOLIO_TYPE,
    ),
    fromReceipt(receivedOnReturn(inputs, "schedule_1_line_8z")),
    fromReceipt(investmentIncomeAboveBoxes(inputs)),
    fromReceipt(ptpNetIncome(inputs)),
  );

/* Line 5's portfolio royalty expenses. */
export const royaltyInvestmentExpenses = (inputs: ResolverInputs): Figured =>
  addFigured(
    known(0),
    ...royaltyProperties(inputs).map(royaltyExpenses),
    ...k1RoyaltiesOnReturn(inputs).map(k1RoyaltyExpenses),
  );
