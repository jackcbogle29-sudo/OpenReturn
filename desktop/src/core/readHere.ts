/*
 * The setting "Read documents on this computer". Cade's code knows it as REDACT_IDS, which a
 * server gets from its environment: on, a model gets a file as the text read from it here, and
 * tokens such as [SSN-1] in place of private values. AGENTS.md, "ID redaction", says what
 * follows it, and what it does not cover.
 */
import { PLACEHOLDER_RE } from "@openreturn/engine";
import { allValues } from "../../../cade/src/mastra/db/idVault";
import { redactIds } from "../../../cade/src/mastra/models";
import { KINDS } from "../../../cade/src/mastra/redact/kinds";
import { kindOf } from "../../../cade/src/mastra/redact/tokens";
import type { PlanItem } from "./memory";

export const READ_HERE = "Read documents on this computer";

export const isReadHere = redactIds;

export function followReadHere(isOn: boolean): void {
  process.env.REDACT_IDS = isOn ? "1" : "";
}

/**
 * For what gives a model a file, or a file's words, outside of a return's conversation. Tokens
 * belong to a return, and without one there is nowhere to keep what they stand for.
 */
export function stopIfReadHere(what: string): void {
  if (!isReadHere()) return;
  throw new Error(
    `${what} is off while "${READ_HERE}" is on, because it sends the model the file itself. ` +
      `Enter the figures by hand, or give Cade a supporting document in a return.`,
  );
}

/** Shows a person the value where Cade wrote its token, and of an ID number the last four digits. */
export async function valueShower(scope: {
  userId: string;
  filingId: string;
}): Promise<(text: string) => string> {
  const values = new Map((await allValues(scope)).map(({ token, value }) => [token, value]));
  return (text) =>
    text.replace(PLACEHOLDER_RE, (token) => {
      const value = values.get(token);
      if (value === undefined) return token;
      const isNumber = KINDS[kindOf(token)].family === "number";
      return isNumber ? `…${value.replace(/[^\p{L}\d]/gu, "").slice(-4)}` : value;
    });
}

/** Values belong to the current filing's display, never to the plan the model reads. */
export function displayPlan(plan: PlanItem[], show: (text: string) => string): PlanItem[] {
  return plan.map((item) => ({
    ...item,
    title: show(item.title),
    ...(item.note !== undefined ? { note: show(item.note) } : {}),
  }));
}
