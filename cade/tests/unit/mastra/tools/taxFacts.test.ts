import { RequestContext } from "@mastra/core/request-context";
import { describe, expect, it, vi } from "vitest";
import type { CadeRequestContext } from "../../../../src/mastra/server/requestContext";
import { MAX_FACTS_PER_CALL, recordTaxFacts } from "../../../../src/mastra/tools/core/taxFacts";

/* The call must stop before any DB access: the filing lookup is a stub. */
vi.mock("../../../../src/mastra/db/filings", () => ({
  resolveOwnerFilingForYear: async () => {
    throw new Error("filing lookup reached (test stub)");
  },
}));

const fact = (index: number) => ({
  category: "identity" as const,
  key: `identity.test_${index}`,
  value: "x",
  sourceNote: "test",
});

/* The user identity userMiddleware would have set; the tool's schema requires it. */
const context = {
  requestContext: new RequestContext<CadeRequestContext>([
    ["userId", "owner-test"],
    ["userEmail", "owner@example.test"],
  ]),
};

const record = (...facts: unknown[]) =>
  (
    recordTaxFacts as unknown as {
      execute: (input: unknown, context: unknown) => Promise<unknown>;
    }
  ).execute({ year: 2025, facts }, context);

const run = (count: number) => record(...Array.from({ length: count }, (_, i) => fact(i)));

/* The cap check runs before any DB access, so these calls write nothing. */
describe("record-tax-facts", () => {
  it.each([0, MAX_FACTS_PER_CALL + 1])("refuses %i facts and records nothing", async (count) => {
    await expect(run(count)).rejects.toThrow(/Nothing was recorded/);
  });

  it("passes the cap check with the maximum number of facts", async () => {
    /* Past the cap check, the next step is the filing lookup (stubbed above). */
    await expect(run(MAX_FACTS_PER_CALL)).rejects.toThrow(/filing lookup reached/);
  });

  const recordSsn = (key: string, value: unknown) =>
    (
      recordTaxFacts as unknown as {
        execute: (input: unknown, context: unknown) => Promise<unknown>;
      }
    ).execute(
      { year: 2025, facts: [{ category: "identity", key, value, sourceNote: "test" }] },
      context,
    );

  it.each(["###-##-####", "123-45-678", ""])(
    "refuses the SSN %j and records nothing",
    async (value) => {
      await expect(recordSsn("identity.ssn", value)).rejects.toThrow(
        /9 digits.*Nothing was recorded/,
      );
    },
  );

  it("refuses a spouse SSN that is not 9 digits", async () => {
    await expect(recordSsn("identity.spouse.ssn", "XXX-XX-1234")).rejects.toThrow(/9 digits/);
  });

  it.each(["123-45-6789", "123456789"])("accepts the SSN %j", async (value) => {
    /* Past the SSN check, the next step is the filing lookup (stubbed above). */
    await expect(recordSsn("identity.ssn", value)).rejects.toThrow(/filing lookup reached/);
  });

  /* A document id written by the model could be made up: only attach-document records one. */
  it("refuses an attachment key and names attach-document", async () => {
    const result = (
      recordTaxFacts as unknown as {
        execute: (input: unknown, context: unknown) => Promise<unknown>;
      }
    ).execute(
      {
        year: 2025,
        facts: [
          fact(0),
          {
            category: "other",
            key: "attachment.schedule-c.inventory-change-explanation.shop",
            value: { documentId: "made-up" },
            sourceNote: "test",
          },
        ],
      },
      context,
    );
    await expect(result).rejects.toThrow(/Nothing was recorded.*attach-document/);
  });

  it("refuses two facts with one key: the second would replace the first", async () => {
    const twice = record(fact(0), fact(1), fact(0));
    await expect(twice).rejects.toThrow(/^identity\.test_0 is in this call twice/);
  });

  it("refuses a call without the user identity before running", async () => {
    const result = await (
      recordTaxFacts as unknown as {
        execute: (input: unknown, context: unknown) => Promise<unknown>;
      }
    ).execute({ year: 2025, facts: [fact(0)] }, undefined);
    expect(result).toMatchObject({ error: true });
    expect((result as { message: string }).message).toMatch(/Request context validation failed/);
  });
});

const payment = (value: unknown, slug = "q1") => ({
  category: "estimated_payments",
  key: `estimated_tax.payment.${slug}`,
  value,
  sourceNote: "test",
});

/*
 * A form counts an estimated tax fact it cannot read as none, so the payment
 * would leave the return with no word. Past the checks, the next step is the
 * filing lookup (stubbed above).
 */
describe("record-tax-facts: estimated tax facts", () => {
  it.each<[string, unknown]>([
    ["text", "1,000"],
    ["no amount", { date: "2025-04-15" }],
    ["an amount in text", { date: "2025-04-15", amount: "1000" }],
    ["a negative amount", { date: "2025-04-15", amount: -1000 }],
    ["a date as printed", { date: "04/15/2025", amount: 1000 }],
    ["a day no month has", { date: "2025-06-31", amount: 1000 }],
  ])("refuses a payment with %s and says what to record", async (_, value) => {
    await expect(record(payment(value))).rejects.toThrow(
      /^Nothing was recorded\. "estimated_tax\.payment\.q1" holds \{ date: "YYYY-MM-DD", amount \}/,
    );
  });

  it.each<[string, unknown]>([
    ["a day and an amount", { date: "2026-01-15", amount: 1000 }],
    ["the amount alone", 1000],
    ["0 to take it back", 0],
  ])("takes a payment with %s", async (_, value) => {
    await expect(record(payment(value))).rejects.toThrow(/filing lookup reached/);
  });

  it.each(["2024-04-15", "2025-01-15", "2026-01-16", "2026-04-15"])(
    "asks which year a payment of %s was for, and takes it for 2025",
    async (date) => {
      await expect(record(payment({ date, amount: 1000 }))).rejects.toThrow(
        /^Nothing was recorded\..*which tax year.*taxYear: 2025/,
      );
      await expect(record(payment({ date, amount: 1000, taxYear: 2025 }))).rejects.toThrow(
        /filing lookup reached/,
      );
    },
  );

  it.each([
    ["estimated_payments", "estimated_tax.q1", "estimated_tax.payment.<slug>"],
    ["other", "estimated_tax.payment", "estimated_tax.payment.<slug>"],
    ["estimated_payments", "federal_payments.estimated_tax", "estimated_tax.payment.<slug>"],
    ["estimated_payments", "ca_payments.q1", "ca_payments.estimated_tax"],
    [
      "estimated_payments",
      "ca_estimated_tax_penalty.payment_on",
      "ca_estimated_tax_penalty.payment_on.<slug>",
    ],
  ])("refuses the %s key %s that no form reads, and names %s", async (category, key, right) => {
    const result = record({ category, key, value: 1000, sourceNote: "test" });
    await expect(result).rejects.toThrow(`No form reads "${key}"`);
    await expect(result).rejects.toThrow(right);
  });

  it.each([
    ["estimated_tax.extension_payment", "2,000"],
    ["estimated_tax_penalty.waiver_request", true],
    ["estimated_tax_penalty.return_filed_and_paid_on", "March 2"],
    ["farmer_estimated_tax.filed_and_paid_by_march_2", "yes"],
    ["ca_payments.estimated_tax", { date: "2025-04-15", amount: 1000 }],
  ])("refuses %s = %j", async (key, value) => {
    const result = record({ ...payment(value), key });
    await expect(result).rejects.toThrow(`Nothing was recorded. "${key}" holds`);
  });

  it.each([
    ["prior_year.federal_tax", 12000],
    ["ca_withholding.form_592b", 300],
    ["state_local_tax.estimated_payments", 4000],
  ])("takes %s in the category: another question's fact", async (key, value) => {
    await expect(record({ ...payment(value), key })).rejects.toThrow(/filing lookup reached/);
  });
});
