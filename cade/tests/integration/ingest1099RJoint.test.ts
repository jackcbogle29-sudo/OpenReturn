/*
 * Two spouses' Forms 1099-R from one payer, through the tool, a real app.db (a
 * temp file) and the engine. The forms match: same payer, code 7, $5,000 gross
 * and taxable, $500 withheld, no account number. On a joint return both reach
 * Form 1040: "On a joint return, you and your spouse report your combined
 * income" (irs-pub-17-2025::sec::married-filing-jointly::b01); box 1 goes on
 * line 4a or 5a (irs-1040-inst-2025::sec::lines-5a-and-5b::b01), and "Include
 * on line 25b any federal income tax withheld on your Form(s) 1099-R"
 * (irs-1040-inst-2025::sec::line-25b-form-s-1099::b01).
 */

import type { EvaluatedScenario } from "@openreturn/engine";
import { loadScenario } from "@openreturn/engine/scenarios";
import { setTimeout as sleep } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import { callTool, evaluate, filingOf, lineOf, type Filing } from "./scenarioFiling";

const { ingest1099R } = await import("../../src/mastra/tools/ingest/ingest1099R");

/* A made-up couple filing jointly, with no Form 1099-R of their own. */
const base = await loadScenario("vilnar");

interface Form {
  owner: "taxpayer" | "spouse";
  gross: number;
  withheld: number;
  ira: boolean;
  distributionId?: string;
  corrects?: boolean;
}

const ingest = (filing: Filing, form: Form) =>
  callTool<{ factKey: string; distributionId: string }>(ingest1099R, filing, {
    payer: { name: "Example Retirement Plan", tin: "00-0000001" },
    owner: form.owner,
    distributionId: form.distributionId,
    corrects: form.corrects,
    boxes: {
      box1: form.gross,
      box2a: form.gross,
      box4: form.withheld,
      box7: "7",
      box7IraSepSimple: form.ira,
    },
    sourceNote: "test",
  });

const line = (scenario: EvaluatedScenario, id: string) => lineOf(scenario, `form-1040.line.${id}`);

describe("two spouses' matching Forms 1099-R from one payer", () => {
  it("keep both pensions: $10,000 on line 5b and $1,000 on line 25b", async () => {
    const filing = await filingOf(base, "pension-couple");
    const before = await evaluate(filing);
    expect([line(before, "5b"), line(before, "25b")]).toEqual([undefined, undefined]);

    const taxpayer = await ingest(filing, {
      owner: "taxpayer",
      gross: 5000,
      withheld: 500,
      ira: false,
    });
    const spouse = await ingest(filing, {
      owner: "spouse",
      gross: 5000,
      withheld: 500,
      ira: false,
    });
    expect(spouse.factKey).not.toBe(taxpayer.factKey);

    const after = await evaluate(filing);
    expect(line(after, "5b")).toBe(10000);
    expect(line(after, "25b")).toBe(1000);

    /* A corrected spouse's form, under the id the call returned, replaces only that form. */
    await sleep(5);
    await ingest(filing, {
      owner: "spouse",
      gross: 6000,
      withheld: 600,
      ira: false,
      distributionId: spouse.distributionId,
      corrects: true,
    });
    const corrected = await evaluate(filing);
    expect(line(corrected, "5b")).toBe(11000);
    expect(line(corrected, "25b")).toBe(1100);
  });

  it("keep both IRA distributions: $10,000 on line 4b and $1,000 on line 25b", async () => {
    const filing = await filingOf(base, "ira-couple");
    await ingest(filing, { owner: "taxpayer", gross: 5000, withheld: 500, ira: true });
    await ingest(filing, { owner: "spouse", gross: 5000, withheld: 500, ira: true });
    const after = await evaluate(filing);
    expect(line(after, "4b")).toBe(10000);
    expect(line(after, "25b")).toBe(1000);
  });
});
