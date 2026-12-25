/*
 * Every routed loss or deduction that the Partner's Basis Worksheet or
 * Form 7203 limits, independent of the paper's box and code (tested in
 * federal/passThrough/boxTables.test.ts). A California form cannot
 * decide which limits apply by looking at its own item alone.
 *
 * ca-565-sched-k1-inst-2025::sec::basis-rules::b01 and
 * ca-100s-sched-k1-inst-2025::sec::basis-rules::b01: all the income first.
 * A federal 1,000 gain covers 200 with no opening basis. California has
 * only 50 of that gain, so without its own basis it must stop. With 200 of
 * opening basis, both limits pass the item. Reverse the gains and the
 * California return must use the 200 instead of 50, or identify the
 * deduction that its form cannot recompute.
 */
import { describe, expect, it } from "vitest";
import { makeCaPassiveCarryoverKey } from "../../../../../src/facts/index.js";
import { isPartIIIItem } from "../../../../../src/federal/passThrough/basisComputation.js";
import {
  passThroughEntitiesOnReturn,
  type PassThroughEntity,
  type PassThroughItem,
} from "../../../../../src/federal/passThrough/items.js";
import {
  labelOf,
  roleOf,
  type ItemType,
} from "../../../../../src/federal/passThrough/itemTypes.js";
import { isPartnerLossItem } from "../../../../../src/federal/passThrough/partnerBasis.js";
import { ROUTES } from "../../../../../src/federal/passThrough/routes.js";
import { californiaLimits } from "../../../../../src/state/ca/3801/californiaLimits.js";
import { factsOf } from "../../../../helpers/californiaK1Return.js";

type Form = "1120-S" | "1065" | "8865";

function itemOf(type: ItemType, amount: number): PassThroughItem {
  return {
    type,
    amount,
    label: labelOf(type),
    box: "statement",
    entityKey: "Shop",
    ...(type === "net_section_1231_gain" && { kind: "business" }),
  };
}

function lossOf(type: ItemType) {
  return itemOf(type, roleOf(type) === "deduction" || type === "foreign_tax_paid" ? 200 : -200);
}

function outcome(form: Form, loss: PassThroughItem, basis: number, reverse = false) {
  const sCorp = form === "1120-S";
  const [base] = passThroughEntitiesOnReturn(
    factsOf("Shop", { boxes: [], sCorporation: sCorp }),
    true,
  ).entities;
  const capital =
    loss.type === "net_long_term_capital_gain" || loss.type === "net_short_term_capital_gain";
  const section = loss.type === "net_section_1231_gain";
  const [federal, california] = reverse ? [50, 1_000] : [1_000, 50];
  const gain = itemOf(capital ? "net_section_1231_gain" : "net_long_term_capital_gain", federal);
  const entity: PassThroughEntity = {
    ...base,
    form,
    k1: form === "8865" ? { form, entityName: base.name, entityEin: base.ein, boxes: [] } : base.k1,
    items: [loss, gain].map((item) => ({ ...item, entityKey: base.key })),
    holding: {
      ...base.holding,
      partnershipBasisAtStart: basis,
      stockBasisAtStart: basis,
      materiallyParticipated: true,
      activelyParticipated: false,
      tradesFinancialInstruments: loss.type === "trading_income",
      foreignLiabilitiesAtStart: { recourse: 0 },
      foreignLiabilitiesAtEnd: { recourse: 0 },
      californiaCapitalGain: capital ? -200 : california,
      californiaSection1231Gain: capital ? california : section ? -200 : undefined,
    },
  };
  const facts = [{ key: makeCaPassiveCarryoverKey(entity.key), category: "rental", value: 0 }];
  const { results } = californiaLimits(facts, [entity], {
    filingStatus: "single",
    modifiedAgiFloor: 330_000,
    passiveRentals: { part4: [], part5: [], waitingKeys: [] },
  });
  return results[0].limit;
}

for (const form of ["1065", "8865", "1120-S"] as const) {
  const limited = form === "1120-S" ? isPartIIIItem : isPartnerLossItem;
  const types = Object.keys(ROUTES[form]) as ItemType[];
  const losses = types.map(lossOf).filter(limited);
  describe(`California limits across ${form} routes`, () => {
    it.each(losses)("checks $type against California's own gain", (loss) => {
      const short = outcome(form, loss, 0);
      // A loss on Form 4684 cannot be placed on the federal return either.
      if (loss.type === "involuntary_conversion_gain") {
        expect(short).toMatchObject({
          kind: "unsupported",
          reason: expect.stringMatching(/Form 4684/),
        });
        return;
      }
      expect(short).toMatchObject({
        kind: "unsupported",
        reason: expect.stringMatching(/Shop Fund.*California's own basis/),
      });
      const covered = outcome(form, loss, 200);
      expect(covered.kind).toBe("allowed");
      if (covered.kind === "allowed") {
        expect(covered.allowed).toContainEqual(
          expect.objectContaining({ type: loss.type, amount: loss.amount }),
        );
      }
    });

    it.each(losses.filter((item) => item.type !== "involuntary_conversion_gain"))(
      "takes the full California $type or names the blocked item when federal basis is lower",
      (loss) => {
        const result = outcome(form, loss, 0, true);
        if (
          [
            "ordinary_business_income",
            "net_rental_real_estate_income",
            "other_net_rental_income",
            "trading_income",
            "net_section_1231_gain",
            "net_long_term_capital_gain",
            "net_short_term_capital_gain",
          ].includes(loss.type)
        ) {
          expect(result.kind).toBe("allowed");
          if (result.kind !== "allowed") return;
          expect(result.allowed).toContainEqual(
            expect.objectContaining({ type: loss.type, amount: loss.amount }),
          );
          /*
           * California's result is before FTB 3801. The federal amount
           * already passed Form 8582. A portfolio gain frees no rental
           * loss (IRC 469(e)(1)), and the owner did not actively participate.
           */
          const federal = result.federal.filter((item) => item.type === loss.type);
          const rental =
            loss.type === "net_rental_real_estate_income" ||
            loss.type === "other_net_rental_income";
          expect(federal.map((item) => item.amount)).toEqual(rental ? [] : [-50]);
        } else {
          expect(result).toMatchObject({
            kind: "unsupported",
            reason: expect.stringContaining(labelOf(loss.type)),
          });
        }
      },
    );
  });
}
