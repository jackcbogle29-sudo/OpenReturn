import { RequestContext } from "@mastra/core/request-context";
import type { AIDecisionRow, TaxFactRow } from "@openreturn/engine/facts";
import type { CadeRequestContext } from "../../../../src/mastra/server/requestContext";

/*
 * An in-memory filing for the K-1 tools: what they write, they read back, and the
 * engine evaluates. A test mocks the db modules with these stubs.
 */
export const store = { facts: [] as TaxFactRow[], decisions: [] as AIDecisionRow[], broken: false };

export function clearStore(): void {
  store.facts = [];
  store.decisions = [];
  store.broken = false;
}

type Written = Partial<TaxFactRow> & Pick<TaxFactRow, "key" | "value" | "category">;
const put = (fact: Written) => store.facts.unshift(fact as TaxFactRow);

export const taxFactsStub = {
  recordFact: async (_scope: unknown, fact: Written) => void put(fact),
  recordFacts: async (_scope: unknown, facts: Written[]) => facts.forEach(put),
  recordPlannedFacts: async (
    _scope: unknown,
    plan: () => Promise<{ facts: Written[]; note?: string }>,
  ) => {
    const planned = await plan();
    planned.facts.forEach(put);
    return planned;
  },
  listFacts: async (_scope: unknown, { category }: { category?: string } = {}) =>
    store.facts.filter((fact) => category === undefined || fact.category === category),
  newestFacts: (rows: TaxFactRow[]) =>
    rows.filter((row, at) => rows.findIndex((each) => each.key === row.key) === at),
  /* The newest row of each key, as the db module gives them. */
  listFactsByKeys: async (_scope: unknown, _year: number, keys: string[]) =>
    keys.flatMap((key) => store.facts.filter((fact) => fact.key === key).slice(0, 1)),
};
export const assumptionsStub = { listAssumptions: async () => [] };
export const decisionsStub = {
  recordDecision: async (_scope: unknown, decision: AIDecisionRow) =>
    void store.decisions.unshift(decision),
  /* Only the engine's evaluation reads them: broken, the tools write and cannot read the questions. */
  listDecisions: async (_scope: unknown, { decisionKey }: { decisionKey?: string } = {}) => {
    if (store.broken) throw new Error("the database is away");
    return store.decisions.filter(
      (each) => decisionKey === undefined || each.decisionKey === decisionKey,
    );
  },
};
export const filingsStub = {
  resolveOwnerFilingForYear: async () => ({ id: "filing-test", taxYear: 2025 }),
};

/* The facts written, oldest first. */
export const written = () =>
  [...store.facts].reverse().map(({ key, value, category }) => ({ key, value, category }));
export const valueOf = (key: string) => store.facts.find((fact) => fact.key === key)?.value;

export const decide = (values: Record<string, unknown>) => {
  for (const [decisionKey, decision] of Object.entries(values)) {
    store.decisions.unshift({
      decisionKey,
      decision,
      supportingFactKeys: [],
    } as unknown as AIDecisionRow);
  }
};

const context = {
  requestContext: new RequestContext<CadeRequestContext>([
    ["userId", "owner-test"],
    ["userEmail", "owner@example.test"],
  ]),
};

type Tool = { execute?: unknown; inputSchema?: unknown };
type Execute = (input: unknown, context: unknown) => Promise<Record<string, unknown>>;

/* The tool as Cade calls it: the input parsed by the tool's own schema. */
export const call = (tool: Tool, input: unknown) => {
  const schema = tool.inputSchema as { parse: (value: unknown) => unknown };
  return (tool.execute as Execute)(schema.parse(input), context);
};
