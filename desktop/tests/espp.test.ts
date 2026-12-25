/* A confirmed amount in W-2 box 1 belongs to the purchases and sales it covered. */
import { expect, it } from "vitest";
import { cadeAgent, connectCade } from "../src/core/cade";
import { FilingStore } from "../src/core/filingStore";
import { ThreadMemoryStore } from "../src/core/memory";
import { createSqliteKernel } from "./support/sqliteKernel";

const plan = {
  employer: { name: "Example", tin: "00-0000001" },
  box1: "07/01/2024",
  box2: "12/31/2024",
  box3: 60,
  box4: 80,
  box5: 51,
  box6: 200,
  box8: 51,
};
const trade = {
  description: "EXAMPLE",
  quantity: 200,
  dateAcquired: plan.box2,
  dateSold: "03/14/25",
  proceeds: 18000,
  costBasis: 10200,
  term: "short_term",
  basisReported: true,
};
const wages = {
  employer: { name: "Example", ein: plan.employer.tin },
  box1: 85800,
  box2: 9000,
  box3: 80000,
  box4: 4960,
  box5: 80000,
  box6: 1160,
  box14: [{ label: "DISQ", amount: 5800 }],
  box15: "CA",
  box16: 85800,
  box17: 2000,
};

it.each(["Form 3922", "W-2", "1099-B", "payroll W-2"])(
  "asks again after a corrected %s, even under the same key",
  async (changed) => {
    const kernel = await createSqliteKernel();
    await connectCade(kernel);
    const store = new FilingStore(kernel);
    const filing = await store.createFiling(2025, "Plan");
    await store.recordDecision(filing.id, 2025, {
      decisionKey: "decisions.scope.must_file_federal",
      decision: true,
      rationale: "Wages",
    });
    const ctx = { userId: filing.ownerId, filingId: filing.id, taxYear: 2025 };
    const { registry } = cadeAgent("return", new ThreadMemoryStore(kernel.db), "plan");
    async function call(name: string, input = {}) {
      const tool = registry.getTool(name)!;
      return (await tool.execute(tool.inputSchema.parse({ year: 2025, ...input }), ctx)) as {
        factKey: string;
        tradeIds: string[];
        pendingFacts: string[];
      };
    }
    const key = "espp.income_in_w2.example";
    const asks = async () =>
      (await call("get-case-state")).pendingFacts.filter((asked) => asked === key);
    const answer = (value: number) =>
      call("record-tax-facts", {
        facts: [{ category: "other", key, value, sourceNote: "Payroll confirmed" }],
      });
    const broker = (changes = {}) =>
      call("ingest-1099-b", {
        payer: { name: "Broker", tin: "00-0000002" },
        form: "1099-B",
        trades: [{ ...trade, ...changes }],
      });
    const { factKey: purchaseKey } = await call("ingest-3922", plan);
    const {
      tradeIds: [id],
    } = await broker();
    await call("record-espp-sales", {
      purchaseKey,
      sales: [{ tradeKey: `account.broker.trades.${id}`, shares: 200 }],
      otherDisposition: false,
      sourceNote: "Confirmed sale",
    });
    if (changed === "payroll W-2") {
      const payroll = { ...wages, employer: { name: "Payroll", ein: "00-0000004" } };
      const { factKey } = await call("ingest-w2-structured", payroll);
      await answer(5800);
      await call("ingest-w2-structured", payroll);
      expect(await asks()).toEqual([]);
      const correction = { ...payroll, corrects: factKey, corrected: true };
      await call("ingest-w2-structured", { ...correction, box2: 9100 });
      expect(await asks()).toEqual([]);
      await call("ingest-w2-structured", { ...correction, box1: 80000 });
      expect.soft(await asks()).toEqual([key]);
      await answer(0);
      expect(await asks()).toEqual([]);
      for (const fact of await store.listFacts(filing.id)) {
        if (fact.key === factKey) await store.deleteFact(fact.id);
      }
      expect.soft(await asks()).toEqual([key]);
      return;
    }
    const { factKey } = await call("ingest-w2-structured", wages);
    expect(await asks()).toEqual([key]);
    await answer(changed === "W-2" ? 0 : 5800);
    await call("ingest-3922", plan);
    await call("ingest-w2-structured", wages);
    await call("ingest-w2-structured", {
      ...wages,
      employer: { name: "Other", ein: "00-0000003" },
      box1: 60000,
    });
    expect(await asks()).toEqual([]);
    if (changed === "Form 3922")
      await call("ingest-3922", { ...plan, corrects: purchaseKey, box4: 81 });
    if (changed === "W-2")
      await call("ingest-w2-structured", { ...wages, corrects: factKey, box1: 85850 });
    if (changed === "1099-B") await broker({ correctsTradeId: id, proceeds: 18200 });
    expect(await asks()).toEqual([key]);
    await answer(5800);
    expect(await asks()).toEqual([]);
  },
);
