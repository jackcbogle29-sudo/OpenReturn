import { createTool } from "@mastra/core/tools";
import { k1ItemsOf, sum } from "@openreturn/engine";
import {
  caScheduleCaAdditionKey,
  isK1FactKey,
  K1_CATEGORY,
  k1EntityIdOf,
  makeK1HoldingFactKey,
  readK1Facts,
  type K1Box,
  type K1FactValue,
  type K1Form,
  type K1HoldingFactValue,
  type K1ScheduleK3,
  type Section199AStatement,
  type TaxFactRow,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { listFacts, newestFacts, recordPlannedFacts } from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { added } from "../core/amounts";
import { k1ProgressFields, k1ProgressOf } from "../core/k1Questions";
import { requireUserContext } from "../core/userContext";
import {
  ingestScheduleK1Input,
  type IngestScheduleK1Input,
  type ScheduleK3Input,
  type Section199AInput,
} from "./ingestScheduleK1Schema";
import { factRow, idFor, slugify, type FactInput, type IngestCtx } from "./ingestShared";
import { answersTakenBack, askAgainField, noteField, recordDocument } from "./recordDocument";
import { K1_KEY_OF_FORM } from "./recordedK1";

const BOX_WORD = "box";

/* "Box 4A " as printed is the box tables' "4a". */
export function boxLabelOf(printed: string): string {
  const text = printed.replaceAll("*", "").trim().toLowerCase();
  return text.startsWith(BOX_WORD) ? text.slice(BOX_WORD.length).trim() : text;
}

/*
 * " zz" is "ZZ"; an empty code is no code. The asterisk that says a statement is
 * attached is no part of it: "will enter an asterisk (*) after the code"
 * (irs-1041k1-inst-2025::sec::part-iii-beneficiary-s-share-of-current-year::b02).
 */
export function boxCodeOf(printed: string | undefined): string | undefined {
  const code = printed?.replaceAll("*", "").trim().toUpperCase();
  return code ? code : undefined;
}

/* One box as the fact holds it: the label and code in the tables' spelling, the amount untouched. */
function printedBox(box: IngestScheduleK1Input["boxes"][number]): K1Box {
  const code = boxCodeOf(box.code);
  return {
    box: boxLabelOf(box.box),
    ...(code === undefined ? {} : { code }),
    ...(box.amount === undefined ? {} : { amount: box.amount }),
    ...(box.kind === undefined ? {} : { kind: box.kind }),
    ...(box.description === undefined ? {} : { description: box.description }),
  };
}

/* The input's object for each form's own items. */
const PART_OF_FORM: Record<
  K1Form,
  "sCorporation" | "partnership" | "foreignPartnership" | "trust"
> = {
  "1120-S": "sCorporation",
  "1065": "partnership",
  "8865": "foreignPartnership",
  "1041": "trust",
};

/* The objects of the other two forms that the call filled: a sign the form is wrong. */
export function otherFormParts(input: IngestScheduleK1Input): string[] {
  return Object.values(PART_OF_FORM).filter(
    (part) => part !== PART_OF_FORM[input.form] && input[part] !== undefined,
  );
}

/* The lines of Schedule K-3's deductions and interest as their totals. */
function k3Of({ relatedDeductions, interestExpense, ...k3 }: ScheduleK3Input): K1ScheduleK3 {
  return {
    ...k3,
    ...(relatedDeductions === undefined ? {} : { relatedDeductions: added(relatedDeductions) }),
    ...(interestExpense === undefined ? {} : { interestExpense: added(interestExpense) }),
  };
}

const withK3 = <Part extends { scheduleK3?: ScheduleK3Input }>(part: Part | undefined) => {
  if (part?.scheduleK3 === undefined)
    return part as (Omit<Part, "scheduleK3"> & { scheduleK3?: K1ScheduleK3 }) | undefined;
  return { ...part, scheduleK3: k3Of(part.scheduleK3) };
};

/* The statement's lines of one business as their total. */
const statementOf = ({
  qualifiedBusinessIncome,
  ...statement
}: Section199AInput): Section199AStatement => ({
  ...statement,
  ...(qualifiedBusinessIncome === undefined
    ? {}
    : { qualifiedBusinessIncome: added(qualifiedBusinessIncome) }),
});

/* The fact value: the entity, the boxes as printed and the form's own items. */
function k1ValueOf(input: IngestScheduleK1Input): K1FactValue {
  const entity = {
    entityName: input.entityName,
    entityEin: input.entityEin,
    ...(input.finalK1 === undefined ? {} : { finalK1: input.finalK1 }),
    ...(input.amendedK1 === undefined ? {} : { amendedK1: input.amendedK1 }),
    boxes: input.boxes.map(printedBox),
    ...(input.section199A === undefined ? {} : { section199A: statementOf(input.section199A) }),
    ...(input.moreSection199A === undefined
      ? {}
      : { moreSection199A: input.moreSection199A.map(statementOf) }),
  };
  switch (input.form) {
    case "1120-S":
      return { form: "1120-S", ...entity, ...withK3(input.sCorporation) };
    case "1065":
      return { form: "1065", ...entity, ...withK3(input.partnership) };
    case "8865":
      return { form: "8865", ...entity, ...withK3(input.foreignPartnership) };
    case "1041":
      return { form: "1041", ...entity, ...input.trust };
  }
}

/* The entity id, the fact key and the value one call records. */
export function k1FactOf(input: IngestScheduleK1Input): {
  entityId: string;
  key: string;
  value: K1FactValue;
} {
  const entityId = idFor(input.entityId, slugify(input.entityName), "entity");
  return { entityId, key: K1_KEY_OF_FORM[input.form](entityId), value: k1ValueOf(input) };
}

const boxId = ({ box, code }: K1Box) => `${box} ${code ?? ""}`;

/* A recorded K-1 with this call's parts on top: a box and code given again replaces its entries, in their place. */
export function withChanges(recorded: K1FactValue, changes: K1FactValue): K1FactValue {
  const changed = new Set(changes.boxes.map(boxId));
  const given = Object.fromEntries(
    Object.entries(changes).filter(([, value]) => value !== undefined),
  );
  const [first] = recorded.boxes.flatMap((each, index) =>
    changed.has(boxId(each)) ? [index] : [],
  );
  const kept = recorded.boxes.filter((each) => !changed.has(boxId(each)));
  const at = first ?? kept.length;
  const boxes = [...kept.slice(0, at), ...changes.boxes, ...kept.slice(at)];
  return { ...recorded, ...given, boxes } as K1FactValue;
}

const notRecorded = (why: string) => new Error(`${why} Nothing was recorded.`);

interface NewK1 {
  entityId: string;
  key: string;
  value: K1FactValue;
}

interface Recorded {
  key: string;
  note?: string;
  askAgain?: string[];
}

const documentName = ({ value }: NewK1) => `Schedule K-1 from ${value.entityName}`;

const taxExemptInterestOf = (key: string, value: unknown): number =>
  isK1Value(value)
    ? sum(
        ...k1ItemsOf(key, value)
          .filter(({ type }) => type === "tax_exempt_interest")
          .map(({ amount }) => amount),
      )
    : 0;

const isK1Value = (value: unknown): value is K1FactValue =>
  typeof value === "object" && value !== null && "boxes" in value;

/*
 * California's part of a K-1's tax-exempt interest is an answer of its owner
 * (record-k1-holding). The answer about the interest of every other form (Schedule
 * CA line 2 column C) can have counted it too, so it is asked again.
 */
const answersAbout = ({ key, value }: FactInput, before: unknown): string[] =>
  taxExemptInterestOf(key, value) === taxExemptInterestOf(key, before)
    ? []
    : [caScheduleCaAdditionKey("2b")];

const OWNERS = { taxpayer: "the taxpayer's", spouse: "the spouse's" };

/* Whose K-1 a key is, when its holding says so. No K-1 prints it: Part II has a name. */
const whoseIn = (rows: ReadonlyArray<TaxFactRow>) => (key: string) => {
  const holding = rows.find((row) => row.key === makeK1HoldingFactKey(k1EntityIdOf(key) ?? ""));
  const { owner } = (holding?.value ?? {}) as K1HoldingFactValue;
  return owner && OWNERS[owner];
};

const digitsOf = (ein: string) => ein.replace(/\D/g, "");

/*
 * Without an entityId, onlyChanges is about the entity's one K-1. With two, both
 * spouses' for example, the name alone would change the first one.
 */
function throwIfTwoFit({ value }: NewK1, facts: ReadonlyArray<TaxFactRow>): void {
  const ein = digitsOf(value.entityEin);
  const whose = whoseIn(facts);
  const same = readK1Facts(facts).k1s.filter((k1) => ein && digitsOf(k1.value.entityEin) === ein);
  if (same.length < 2) return;
  const list = same.map(({ key }) =>
    [`entityId '${k1EntityIdOf(key)}'`, whose(key)].filter(Boolean).join(", "),
  );
  throw notRecorded(
    `onlyChanges: ${same.length} K-1s from ${value.entityName} are recorded (${list.join("; ")}). Pass the entityId of the one that changes. If you cannot tell, ask the user.`,
  );
}

/* onlyChanges: the recorded K-1 with this call's parts on top. */
async function recordChanges(ctx: IngestCtx, k1: NewK1, isNamed: boolean): Promise<Recorded> {
  const { entityId, key, value } = k1;
  if (value.amendedK1 === true) {
    throw notRecorded(
      "onlyChanges: an amended K-1 is a whole new K-1, and a box it no longer has must go. Call again with the whole K-1 and corrects: the recorded one's fact key, without onlyChanges. To add a statement to an amended K-1 that is recorded already, leave amendedK1 out.",
    );
  }
  const { askAgain } = await recordPlannedFacts(ctx.scope, async () => {
    const facts = newestFacts(await listFacts(ctx.scope, { taxYear: ctx.year, limit: null }));
    if (!isNamed) throwIfTwoFit(k1, facts);
    const recorded = readK1Facts(facts).k1s.find((each) => each.key === key);
    if (recorded === undefined) {
      throw notRecorded(
        `onlyChanges: no Form ${value.form} K-1 is recorded under the entityId '${entityId}'. Pass its form and entityId, or the whole K-1 without onlyChanges.`,
      );
    }
    const changed = { category: K1_CATEGORY, key, value: withChanges(recorded.value, value) };
    const document = { name: documentName(k1), answersAbout };
    const takenBack = await answersTakenBack(ctx, document, [changed]);
    return {
      facts: [changed, ...takenBack].map((fact) => factRow(ctx, fact)),
      askAgain: takenBack.map((fact) => fact.key),
    };
  });
  return { key, ...(askAgain.length > 0 && { askAgain }) };
}

/* A whole K-1: a new one, or with corrects the one that takes the recorded one's place. */
async function recordK1(
  ctx: IngestCtx,
  k1: NewK1,
  input: Pick<IngestScheduleK1Input, "form" | "corrects" | "anotherForm">,
): Promise<Recorded> {
  const whose = whoseIn(await listFacts(ctx.scope, { taxYear: ctx.year, limit: null }));
  const { factKey, note, askAgain } = await recordDocument(ctx, input, {
    name: documentName(k1),
    facts: [{ category: K1_CATEGORY, key: k1.key, value: k1.value }],
    keyOf: K1_KEY_OF_FORM[input.form],
    isForm: isK1FactKey,
    idOf: k1EntityIdOf,
    isOneOfAKind: true,
    whose,
    answersAbout,
  });
  return { key: factKey, note, askAgain };
}

export const ingestScheduleK1 = createTool({
  id: "ingest-schedule-k1",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Ingest one Schedule K-1: from an S corporation (Form 1120-S), a partnership (Form 1065), a foreign partnership (Form 8865) or an estate or trust (Form 1041). Call ONCE per K-1. Copy Part I, Part II and every Part III box as printed, one entry per box and code; never add, net or move amounts. Fill only the object for the K-1's form (sCorporation, partnership, foreignPartnership or trust). To add a statement's amount or correct a box later, call again with onlyChanges true; for an amended K-1, the whole K-1 with corrects: the fact key of the first one. Writes one fact under category 'k1'. Returns the entityId for record-k1-holding, the questions this K-1 still needs (openQuestions) what the return cannot take (notHandled), and the lines of other forms it leaves blank (partsNotHandled).",
  inputSchema: ingestScheduleK1Input,
  outputSchema: z.object({
    factKey: z.string(),
    entityId: z.string(),
    holdingKey: z.string(),
    askAgain: askAgainField,
    ...noteField,
    ...k1ProgressFields,
  }),
  execute: async (input, context) => {
    const others = otherFormParts(input);
    if (others.length > 0) {
      throw new Error(
        `A Form ${input.form} K-1 fills only '${PART_OF_FORM[input.form]}'; this call also filled ${others.join(", ")}. Nothing was recorded: check the form and call again.`,
      );
    }
    const { scope, userId, filingId } = await requireUserContext(context);
    const k1 = k1FactOf(input);
    const sourceNote =
      input.sourceNote ?? `Schedule K-1 (Form ${input.form}) from ${input.entityName}`;
    const ctx = { scope, userId, filingId, year: input.year, sourceNote };
    const { key, note, askAgain } = input.onlyChanges
      ? await recordChanges(ctx, k1, Boolean(input.entityId))
      : await recordK1(ctx, k1, input);
    const entityId = k1EntityIdOf(key) ?? k1.entityId;
    const progress = await k1ProgressOf(scope, { id: filingId, taxYear: input.year }, entityId);
    return {
      factKey: key,
      entityId,
      holdingKey: makeK1HoldingFactKey(entityId),
      askAgain,
      note,
      ...progress,
    };
  },
});
