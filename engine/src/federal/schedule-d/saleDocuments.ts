/*
 * Sales that a document other than Form 1099-B or 1099-DA reports.
 *
 * Form 1099-DIV boxes 3, 9 and 10: rows per block of stock
 * (distributionSales.ts). Form 1099-R box 3 of a charitable gift annuity: one
 * row (giftAnnuitySales.ts).
 *
 * Form 1099-S: a sale of a main home or other real estate it reports goes on
 * Form 8949 (irs-1040sd-inst-2025::sec::sale-of-your-home::b01,
 * capital-assets-held-for::b02), from the sale fact that names it
 * (realEstateSales.ts). A Form 1099-S that no fact names waits for its sale.
 */

import { getNewMarketsInvestmentFacts, type RealEstateSaleGap } from "../../facts/index.js";
import { TAX_YEAR } from "../8874/lines.js";
import { distributionSales, mergeDocumentSales, type DocumentSales } from "./distributionSales.js";
import { giftAnnuityFormKeys, giftAnnuityGap, giftAnnuitySales } from "./giftAnnuitySales.js";
import {
  realEstateSales,
  unnamedForms1099S,
  type PersonalUseGains,
  type RealEstateSales,
} from "./realEstateSales.js";

type FactRow = { key: string; value: unknown; category: string };

/* What Schedule D reads: the answers it waits for and the documents that hold its lines. */
export interface SaleDocuments {
  /* The answers to ask, and the documents that wait for them. */
  waitingFor: string[];
  waitingForms: string[];
  /* The Forms 1099-S that no sale names: each files Schedule D and waits for its sale. */
  unreportedForms1099S: string[];
  /* The real estate sales the engine cannot figure (realEstateSale.ts notSupported). */
  unsupportedRealEstateSales: RealEstateSales["unsupported"];
  /* The Forms 1099-R of a charitable gift annuity with box 3 (giftAnnuitySales.ts). */
  giftAnnuityForms: string[];
  /* The real estate sales' part of the Unrecaptured Section 1250 Gain Worksheet line 12 (realEstateSales.ts). */
  realEstateUnrecaptured1250: number;
  /* The buyers' part of the real estate tax (Form 1099-S box 6), which Schedule A line 5b takes off. */
  buyersRealEstateTax: number;
  /* Why a main home sale's California exclusion may differ (homeExclusion.ts); Schedule CA line 7a reads it. */
  californiaHomeSaleGaps: string[];
  /* Column (h) of the personal-use real estate rows, by holding period (Form 4952 line 4d). */
  personalUseRealEstate: PersonalUseGains;
  /* Form 8874 investments disposed of in 2025, requiring section 45D(h) basis reduction. */
  newMarketsDispositions: string[];
}

/* Every Form 8949 row that a document other than Form 1099-B or 1099-DA gives (resolverInputs.ts). */
export function documentSales(
  facts: ReadonlyArray<FactRow>,
  decisionByKey: ReadonlyMap<string, unknown> = new Map(),
): DocumentSales {
  return mergeDocumentSales([
    distributionSales(facts),
    giftAnnuitySales(facts),
    realEstateSales(
      facts,
      decisionByKey.get("decisions.scope.filing_status") === "married_filing_jointly",
    ),
  ]);
}

function newMarketsDispositionKeys(facts: ReadonlyArray<FactRow>, joint: boolean): string[] {
  return getNewMarketsInvestmentFacts(facts)
    .filter(
      ({ value }) =>
        (joint || value.owner !== "spouse") &&
        value.disposedOn !== undefined &&
        value.disposedOn.startsWith(`${TAX_YEAR}-`),
    )
    .map((fact) => fact.key);
}

export function saleDocuments(facts: ReadonlyArray<FactRow>, joint = true): SaleDocuments {
  const distributions = distributionSales(facts);
  const homes = realEstateSales(facts, joint);
  const unnamed = unnamedForms1099S(facts);
  return {
    waitingFor: [
      ...distributions.waitingFor,
      ...homes.waitingFor,
      ...unnamed.map(([, saleKey]) => saleKey),
    ],
    waitingForms: [...distributions.waitingForms, ...homes.waitingForms],
    unreportedForms1099S: unnamed.map(([formKey]) => formKey),
    unsupportedRealEstateSales: homes.unsupported,
    giftAnnuityForms: giftAnnuityFormKeys(facts),
    realEstateUnrecaptured1250: homes.unrecaptured1250,
    buyersRealEstateTax: homes.buyersTax,
    californiaHomeSaleGaps: homes.californiaGaps,
    personalUseRealEstate: homes.personalUse,
    newMarketsDispositions: newMarketsDispositionKeys(facts, joint),
  };
}

/* A sale that waits: the key it is recorded under, and what is missing or cannot be right, in one plain sentence. */
export interface RealEstateSaleWait {
  key: string;
  reason: string;
}

/*
 * Why each real estate sale that waits does, for the person who answers: the
 * sale facts that lack an answer and the Forms 1099-S that no sale names. `joint`:
 * the return is married filing jointly, which decides what the spouse must answer.
 */
export function realEstateSaleWaits(
  facts: ReadonlyArray<FactRow>,
  joint: boolean,
): RealEstateSaleWait[] {
  return [
    ...realEstateSales(facts, joint).waitingFor.map((key) => ({
      key,
      reason: "The sale lacks an answer, or two of its answers cannot both be right.",
    })),
    ...unnamedForms1099S(facts).map(([formKey, key]) => ({
      key,
      reason: `No sale on the return names the Form 1099-S ${formKey}.`,
    })),
  ];
}

/*
 * Section 45D(h) and Regulations section 1.45D-1(f)(1) require reducing basis
 * in a qualified equity investment by the new markets credits determined; the
 * engine does not link Form 8949 trades to Form 8874 investments yet.
 */
export function newMarketsDispositionGap(factKeys: readonly string[]): string {
  return `${factKeys.join(", ")}: a qualified equity investment disposed of in ${TAX_YEAR} requires reducing basis by the new markets credits determined (section 45D(h), Regulations section 1.45D-1(f)(1), irs-8874-form-2025::sec::basis-reduction::b01); the engine does not figure the basis reduction on Form 8949.`;
}

/* Why the engine does not figure a real estate sale (facts/kinds/realEstateSale.ts). */
const REAL_ESTATE_SALE_REASONS: Record<RealEstateSaleGap, string> = {
  paid_over_time:
    "the buyer pays over time, so the gain is an installment sale on Form 6252, which the engine does not take from a real estate sale.",
  exchange:
    "the property was traded in a section 1031 exchange (Form 8824), which the engine does not take from a real estate sale.",
  foreclosure_or_short_sale:
    "the amount realized in a foreclosure or a sale for less than the loan depends on the debt and on who is liable for it (Pub. 4681), which the engine does not figure.",
  home_rented_when_sold:
    "the home was a rental when it was sold and the exclusion is claimed: Form 4797 takes the gain and, on line 2, the exclusion (irs-4797-inst-2025::sec::sale-of-home-used-for-business::b03), which the engine does not figure.",
  other_depreciation:
    "depreciation other than straight line, or on appliances or furniture sold with the property, makes a part of the gain ordinary income (Form 4797 Part III), which the engine does not split from a real estate sale.",
  held_for_resale:
    "property bought to fix and resell is a business's inventory (Schedule C), not a capital asset.",
  price_not_final:
    "a part of the price depends on a later event, and the engine does not figure such a sale.",
  gift_below_basis:
    "a gift worth less than the giver's basis has one basis for a gain and another for a loss, which the engine does not figure.",
  condemned:
    "a sale to a government, or under its threat to take the property, has its own rules (section 1033) that the engine does not figure.",
  former_home_sold_at_loss:
    "the owner lived in the property or used it personally before renting it out or holding it as an investment, so a loss starts from the smaller of its basis and its value on the day of the change (Pub. 551), which the engine does not figure.",
  sold_to_related_party:
    "a loss on a sale to a relative, or to a company or trust of the owner, is not deductible (section 267), and a gain on depreciable property sold to such a company or trust is ordinary income (section 1239); the engine does not figure either from a real estate sale.",
  rental_losses_not_used:
    "the property was once a rental or a business property and still has losses that were never allowed; the sale releases them (section 469(g)), which the engine does not figure from a real estate sale.",
};

/*
 * Lines 7, 15 and 16 while a document's sale is not settled: a gap for a
 * charitable gift annuity (line 5b), a 2025 Form 8874 QEI disposition (section
 * 45D(h) basis reduction) or a real estate sale the engine cannot figure, blank
 * while an answer is missing (it is asked). Undefined when nothing holds them.
 */
export function saleDocumentHold(
  documents: SaleDocuments | undefined,
): { gap: string } | { waits: true } | undefined {
  const giftAnnuities = documents?.giftAnnuityForms ?? [];
  const newMarkets = documents?.newMarketsDispositions ?? [];
  const gaps = [
    ...(giftAnnuities.length > 0 ? [giftAnnuityGap(giftAnnuities)] : []),
    ...(newMarkets.length > 0 ? [newMarketsDispositionGap(newMarkets)] : []),
    ...(documents?.unsupportedRealEstateSales ?? []).map(
      ({ key, reason }) => `${key}: ${REAL_ESTATE_SALE_REASONS[reason]}`,
    ),
  ];
  if (gaps.length > 0) return { gap: gaps.join(" ") };
  return (documents?.waitingFor.length ?? 0) > 0 ? { waits: true } : undefined;
}
