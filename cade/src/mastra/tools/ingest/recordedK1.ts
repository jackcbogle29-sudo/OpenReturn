import { outdatedK1Answers } from "@openreturn/engine";
import {
  makeForeignPartnershipK1FactKey,
  makePartnershipK1FactKey,
  makeSCorporationK1FactKey,
  makeTrustK1FactKey,
  readK1Facts,
  type K1FactValue,
  type K1Form,
} from "@openreturn/engine/facts";
import { listDecisions } from "../../db/aiDecisions";
import type { Scope } from "../../db/appDb";
import { listFacts, listFactsByKeys, newestFacts } from "../../db/taxFacts";
import type { FactInput, IngestCtx } from "./ingestShared";
import type { TakenBack } from "./recordDocument";

export const K1_KEY_OF_FORM: Record<K1Form, (entityId: string) => string> = {
  "1120-S": makeSCorporationK1FactKey,
  "1065": makePartnershipK1FactKey,
  "8865": makeForeignPartnershipK1FactKey,
  "1041": makeTrustK1FactKey,
};

/* The K-1 recorded under this id, the newest one; undefined with none. */
export async function recordedK1(
  scope: Scope,
  year: number,
  entityId: string,
): Promise<{ key: string; value: K1FactValue } | undefined> {
  const keys = Object.values(K1_KEY_OF_FORM).map((keyOf) => keyOf(entityId));
  return readK1Facts(await listFactsByKeys(scope, year, keys)).k1s[0];
}

/* Before anyone has said the filing status, every K-1 is on the return. */
async function statusOf({ scope }: IngestCtx) {
  const decisionKey = "decisions.scope.filing_status";
  const [status] = await listDecisions(scope, { decisionKey, limit: 1 });
  return {
    joint: status === undefined || status.decision === "married_filing_jointly",
    separate: status?.decision === "married_filing_separately",
  };
}

export async function isJoint(ctx: IngestCtx): Promise<boolean> {
  return (await statusOf(ctx)).joint;
}

/*
 * The answers that a change of a K-1 or of its owner's answers makes out of
 * date: `why` is the change, for whoever reads the return's facts.
 */
export async function k1AnswersTakenBack(
  ctx: IngestCtx,
  changes: FactInput[],
  why: string,
): Promise<TakenBack> {
  const before = newestFacts(await listFacts(ctx.scope, { taxYear: ctx.year, limit: null }));
  const changed = new Set(changes.map((fact) => fact.key));
  const after = [...changes, ...before.filter((fact) => !changed.has(fact.key))];
  const outdated = outdatedK1Answers(before, after, await statusOf(ctx));
  const sourceNote = `Taken back: ${why}`;
  return {
    facts: outdated.map(({ category, key, value }) => ({ category, key, value, sourceNote })),
    askAgain: outdated.flatMap(({ answers }) => answers),
  };
}
