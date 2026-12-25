import type { K1AnswerField } from "@openreturn/engine";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { scheduleK1Skill } from "../../../../src/mastra/skills/scheduleK1";
import {
  K1_LIMITS,
  K1_PARTS,
  K1_STOP,
  K1_UNNAMED,
} from "../../../../src/mastra/skills/scheduleK1Limits";
import { RECORD, recordOf } from "../../../../src/mastra/tools/core/k1Questions";
import { recordK1Holding } from "../../../../src/mastra/tools/entities/recordK1Holding";
import { ingestScheduleK1 } from "../../../../src/mastra/tools/ingest/ingestScheduleK1";

type Json = { properties?: Record<string, Json>; items?: Json };

const inputs: Record<string, Json> = Object.fromEntries(
  [recordK1Holding, ingestScheduleK1].map((tool) => [
    tool.id,
    z.toJSONSchema(tool.inputSchema as unknown as z.ZodType, { io: "input" }) as Json,
  ]),
);

/* The tool and the field that a record line names: "record-k1-holding: atRisk, ..." */
function named(line: string): { tool: string; path: string[] } {
  const [head, rest] = line.split(": ");
  return { tool: head.split(" ")[0], path: (/^[A-Za-z0-9.]+/.exec(rest)?.[0] ?? "").split(".") };
}

const fieldAt = (tool: string, path: string[]) =>
  path.reduce<Json | undefined>((at, name) => at?.properties?.[name], inputs[tool]);

describe("where a K-1 answer goes", () => {
  it.each(Object.entries(RECORD))("%s names a field its tool has", (_field, line) => {
    const { tool, path } = named(line);
    expect(fieldAt(tool, path), line).toBeDefined();
  });

  it("is the field of the same path for the other answers", () => {
    const owners: K1AnswerField[][] = [
      ["loanBalanceAtStart", "newLoans"],
      ["section163j.dispositionGainInAti"],
      ["stockBasis.adjustments.creditRecapture"],
      ["stockBasis.stockAcquiredDescription"],
    ];
    const lines = owners.map((fields) =>
      recordOf({ factKey: "k1.holding.acme", fields, question: "" }),
    );
    expect(lines[0]).toBe("record-k1-holding: loanBalanceAtStart and newLoans");
    for (const line of lines) {
      const { tool, path } = named(line);
      expect(fieldAt(tool, path), line).toBeDefined();
    }
  });

  it("is record-tax-facts, with the category, for a fact of its own", () => {
    const factKey = "ca_payments.k1_estimated_tax";
    expect(recordOf({ factKey, fields: ["whole_fact"], question: "" })).toBe(
      `record-tax-facts: key ${factKey}, category estimated_payments, value the amount`,
    );
  });

  it("records whether this year's PTE credit came through a disregarded single-member LLC", () => {
    const factKey = "ca_pte_elective_credit.delta";
    const line = recordOf({ factKey, fields: ["whole_fact"], question: "" });
    expect(line).toContain(`record-tax-facts: key ${factKey}, category state_local_tax`);
    expect(line).toContain("throughDisregardedSmllc: boolean");
    expect(line).toMatch(/ask.*single.member LLC.*disregarded/i);
  });

  it("records one California regular-tax difference per disregarded LLC, including zero", () => {
    const factKey = "ca_disregarded_entity.tax_on_income";
    const line = recordOf({ factKey, fields: ["whole_fact"], question: "" });
    expect(line).toContain(`record-tax-facts: key ${factKey}, category state_local_tax`);
    expect(line).toContain("[{ entityName: string, taxOnIncome: number }]");
    expect(line).toMatch(/regular tax.*without.*0 for a loss/);
  });
});

describe("the schedule-k1 skill", () => {
  const { instructions } = scheduleK1Skill.skill;

  it("says every limit, and the sentence that opens each", () => {
    expect(instructions).toContain(K1_STOP);
    const missing = [...K1_LIMITS, ...K1_PARTS, ...K1_UNNAMED].filter(
      ({ item, say = "" }) => !instructions.includes(item) || !instructions.includes(say),
    );
    expect(missing).toEqual([]);
  });

  it("names the three lists that the tools return", () => {
    expect(instructions).toContain("`openQuestions`");
    expect(instructions).toContain("`notHandled`");
    expect(instructions).toContain("`partsNotHandled`");
    expect(Object.keys(inputs[ingestScheduleK1.id].properties ?? {})).toContain("onlyChanges");
  });
});
