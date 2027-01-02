/* The real tools and a fresh app.db: the printed statement and later answers have different keys. */
import {
  makeReportedBasisFactKey,
  type TradeFactValue,
  type W2FactValue,
} from "@openreturn/engine/facts";
import { loadScenario } from "@openreturn/engine/scenarios";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeEach, expect, it } from "vitest";

const folder = mkdtempSync(join(tmpdir(), "openreturn-stock-basis-"));
process.env.APP_DB_PATH = join(folder, "app.db");
process.env.DECISION_REVIEW = "off";
const { recordDecision } = await import("../../src/db/aiDecisions");
const { createOwnerFiling } = await import("../../src/db/filings");
const { listFactsByKeys, recordFacts } = await import("../../src/db/taxFacts");
const { getCaseState } = await import("../../src/tools/core/caseState");
const { recordTaxFacts } = await import("../../src/tools/core/taxFacts");
const { ingest1099B } = await import("../../src/tools/ingest/ingest1099B");
const { ingestW2 } = await import("../../src/tools/ingest/ingestW2");
const { brokerage1099Skill } = await import("../../src/skills/brokerage1099");

const merise = await loadScenario("merise");
const year = merise.taxYear;
const sales = merise.facts.filter((fact) => fact.category === "investment_income");
const lots = sales.map((fact) => fact.value as TradeFactValue);
const wage = merise.facts.find((fact) => fact.category === "wages")!.value as W2FactValue;
let scope: { userId: string; filingId: string };
const context = () => ({
  requestContext: { userId: scope.userId, userEmail: "tester@example.test" },
});
const state = () => getCaseState.execute({ year }, context());

beforeEach(async () => {
  scope = { userId: crypto.randomUUID(), filingId: crypto.randomUUID() };
  await createOwnerFiling({ ...scope, taxYear: year });
  await recordFacts(
    scope,
    merise.facts
      .filter((fact) => fact.category === "identity")
      .map((fact) => ({
        ...scope,
        id: crypto.randomUUID(),
        taxYear: year,
        category: fact.category,
        key: fact.key,
        value: fact.value,
        sourceNote: "Synthetic identity",
      })),
  );
  for (const { decisionKey, decision, rationale } of merise.decisions) {
    if (
      decisionKey.startsWith("decisions.trade.") ||
      decisionKey === "decisions.scope.has_reportable_sales"
    )
      continue;
    await recordDecision(scope, {
      ...scope,
      id: crypto.randomUUID(),
      taxYear: year,
      decisionKey,
      decision,
      rationale,
      supportingFactKeys: [],
      confidence: "high",
    });
  }
});
afterAll(() => rmSync(folder, { recursive: true, force: true }));

const wages = () =>
  ingestW2.execute(
    ingestW2.inputSchema.parse({
      year,
      ...wage,
      employer: { name: wage.employerName, ein: wage.employerEin, address: wage.employerAddress },
      box15: "TX",
      box16: 0,
      box17: 0,
      sourceNote: "Synthetic W-2",
    }),
    context(),
  );

async function statement(trades = lots) {
  const input = ingest1099B.inputSchema.parse({
    year,
    accountSlug: "windfinder",
    payer: { name: "Windfinder Brokerage LLC", tin: "00-0001178" },
    form: "1099-B",
    trades: trades.map((sale) => ({ ...sale, term: "short_term", basisReported: true })),
  });
  const { tradeIds, accountSlug } = await ingest1099B.execute(input, context());
  return tradeIds.map((id) => makeReportedBasisFactKey(accountSlug, id));
}

const answer = (key: string, value: number | null) =>
  recordTaxFacts.execute(
    {
      year,
      facts: [
        { category: "capital_gains", key, value, sourceNote: "Taxpayer, stock plan supplement" },
      ],
    },
    context(),
  );

it.each(["before", "after"])(
  "asks for each lot, with the W-2 %s the statement",
  async (when) => {
    if (when === "before") await wages();
    const [first, second] = await statement();
    if (when === "after") await wages();
    expect(await state()).toMatchObject({
      pendingFacts: [first, second],
      readyToFile: false,
      money: null,
    });
    await answer(first!, 8000);
    expect(await state()).toMatchObject({
      pendingFacts: [second],
      readyToFile: false,
      money: null,
    });
    await answer(second!, 12000);
    expect(await state()).toMatchObject({
      pendingFacts: [],
      readyToFile: true,
      money: { federalTax: 56779 },
    });
    await statement();
    expect(await state()).toMatchObject({
      pendingFacts: [],
      readyToFile: true,
      money: { federalTax: 56779 },
    });
    const printed = await listFactsByKeys(
      scope,
      year,
      sales.map((fact) => fact.key),
    );
    expect(printed.map((fact) => fact.value)).toEqual(expect.arrayContaining(lots));
    await answer(first!, null);
    expect(await state()).toMatchObject({ pendingFacts: [first], readyToFile: false, money: null });
  },
  20000,
);

it("keeps all 25 lots from two calls, each waiting for its own basis", async () => {
  await wages();
  const trades = Array.from({ length: 25 }, (_, i) => ({ ...lots[0]!, quantity: i + 1 }));
  const keys = [...(await statement(trades.slice(0, 20))), ...(await statement(trades.slice(20)))];
  expect(new Set(keys).size).toBe(25);
  expect(await state()).toMatchObject({
    pendingFacts: keys.sort(),
    readyToFile: false,
    money: null,
  });
});

it("directs Cade to ask once per company and get the basis for each sale", () => {
  const { instructions } = brokerage1099Skill.skill;
  expect(instructions).toMatch(/once (per|for each) company/i);
  expect(instructions).toMatch(/you or your spouse/i);
  expect(instructions).toMatch(/adjusted cost basis/i);
  expect(instructions).toMatch(/vesting record/i);
  expect(instructions).toMatch(/never estimate/i);
  expect(instructions).toMatch(/CPA/);
  expect(instructions).toMatch(/do not ask for the same amount again/i);
});
