import {
  CA_PAYMENT_KEYS,
  ESTIMATED_TAX_KEYS,
  estimatedTaxFactShape,
} from "@openreturn/engine/facts";
import { describe, expect, it } from "vitest";
import { cadeInstructions } from "../../../../src/mastra/agents/cade.instructions";

/* A key the prompt spells wrong is an amount the return never sees. */
describe("the payment keys in Cade's instructions", () => {
  const named = [
    ...cadeInstructions.matchAll(/`((?:estimated_tax|ca_payments)\.[\w.]+(?:<slug>)?)`/g),
  ].map((match) => match[1]);

  it("are keys a form reads", () => {
    expect(named.filter((key) => estimatedTaxFactShape(key) === undefined)).toEqual([]);
  });

  it("cover the estimated tax, the applied overpayment and the extension payment of both returns", () => {
    expect(named).toEqual(
      expect.arrayContaining([
        "estimated_tax.payment.<slug>",
        ESTIMATED_TAX_KEYS.priorYearOverpaymentApplied,
        ESTIMATED_TAX_KEYS.extensionPayment,
        CA_PAYMENT_KEYS.estimatedTax,
        CA_PAYMENT_KEYS.priorYearOverpaymentApplied,
        CA_PAYMENT_KEYS.extensionPayment,
      ]),
    );
  });
});
