import { createTool } from "@mastra/core/tools";
import { k1ItemsOf, sum } from "@openreturn/engine";
import {
  caScheduleCaAdditionKey,
  K1_CATEGORY,
  k1EntityIdOf,
  makeK1HoldingFactKey,
  readK1Facts,
  type K1Box,
  type K1FactValue,
  type K1Form,
  type K1ScheduleK3,
  type Section199AStatement,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { listFacts, listFactsByKeys, recordPlannedFacts } from "../../db/taxFacts";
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
import { answersTakenBack, askAgainField, recordDocument } from "./recordDocument";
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

/* onlyChanges: the recorded K-1 with this call's parts on top. */
async function recordChanges(ctx: IngestCtx, k1: NewK1): Promise<Recorded> {
  const { entityId, key, value } = k1;
  if (value.amendedK1 === true) {
    throw notRecorded(
      "onlyChanges: an amended K-1 is a whole new K-1, and a box it no longer has must go. Call again with the whole K-1, the same entityId and corrects: true, without onlyChanges. To add a statement to an amended K-1 that is recorded already, leave amendedK1 out.",
    );
  }
  const { askAgain } = await recordPlannedFacts(ctx.scope, async () => {
    const rows = await listFactsByKeys(ctx.scope, ctx.year, [key]);
    const [recorded] = readK1Facts(rows).k1s;
    if (recorded === undefined) {
      throw notRecorded(
        `onlyChanges: no Form ${value.form} K-1 is recorded under the entityId '${entityId}'. Pass its form and entityId, or the whole K-1 without onlyChanges.`,
      );
    }
    const changed = { category: K1_CATEGORY, key, value: withChanges(recorded.value, value) };
    const document = { name: documentName(k1), answersAbout };
    const takenBack = await answersTakenBack(ctx, document, [changed], rows);
    return {
      facts: [changed, ...takenBack].map((fact) => factRow(ctx, fact)),
      askAgain: takenBack.map((fact) => fact.key),
    };
  });
  return askAgain.length > 0 ? { askAgain } : {};
}

/* After "If it is another form, ": both spouses can have a K-1 from one entity, or one owner two interests. */
const IF_ANOTHER =
  "the other spouse's K-1 from this entity or the K-1 of a second interest or account, call again with anotherForm: true and a new entityId, and use that entityId for record-k1-holding too";

const digitsOf = (ein: string) => ein.replace(/\D/g, "");

/*
 * Another recorded K-1 with this EIN. The entity's name is printed in many ways,
 * so the same K-1, amended, can come under a second id and count twice; and both
 * spouses can have a K-1 from one entity. Code cannot tell which it is.
 */
async function throwIfEntityIsRecorded(ctx: IngestCtx, { key, value }: NewK1): Promise<void> {
  const ein = digitsOf(value.entityEin);
  if (ein === "") return;
  const rows = await listFacts(ctx.scope, {
    taxYear: ctx.year,
    category: K1_CATEGORY,
    limit: null,
  });
  const { k1s } = readK1Facts(rows);
  if (k1s.some((k1) => k1.key === key)) return;
  const same = k1s.find((k1) => digitsOf(k1.value.entityEin) === ein);
  if (same === undefined) return;
  throw notRecorded(
    `A Form ${same.value.form} K-1 from ${same.value.entityName}, with the same EIN, is already recorded under ${same.key}. If this is that K-1 again, or its corrected or amended copy, call again with entityId '${k1EntityIdOf(same.key)}' and corrects: true. If it is another form, ${IF_ANOTHER}. If you cannot tell, ask the user.`,
  );
}

/* The K-1 recorded under this id as another form's, when a correction says that the form was wrong. */
async function wrongFormOf(ctx: IngestCtx, { entityId, key }: NewK1): Promise<FactInput[]> {
  const keys = Object.values(K1_KEY_OF_FORM).map((keyOf) => keyOf(entityId));
  const { k1s } = readK1Facts(await listFactsByKeys(ctx.scope, ctx.year, keys));
  if (k1s.some((k1) => k1.key === key)) return [];
  /* A fact has no delete: a null in another category takes its place. */
  return k1s.map((k1) => ({ category: "other", key: k1.key, value: null }));
}

/* A whole K-1: a new one, or with corrects the one that takes the recorded one's place. */
async function recordK1(
  ctx: IngestCtx,
  k1: NewK1,
  { corrects, anotherForm }: Pick<IngestScheduleK1Input, "corrects" | "anotherForm">,
): Promise<Recorded> {
  return recordDocument(ctx, {
    name: documentName(k1),
    facts: [
      { category: K1_CATEGORY, key: k1.key, value: k1.value },
      ...(corrects ? await wrongFormOf(ctx, k1) : []),
    ],
    ifAnother: IF_ANOTHER,
    corrects,
    anotherForm,
    refuse: corrects || anotherForm ? undefined : () => throwIfEntityIsRecorded(ctx, k1),
    answersAbout,
  });
}

export const ingestScheduleK1 = createTool({
  id: "ingest-schedule-k1",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Ingest one Schedule K-1: from an S corporation (Form 1120-S), a partnership (Form 1065), a foreign partnership (Form 8865) or an estate or trust (Form 1041). Call ONCE per K-1. Copy Part I, Part II and every Part III box as printed, one entry per box and code; never add, net or move amounts. Fill only the object for the K-1's form (sCorporation, partnership, foreignPartnership or trust). To add a statement's amount or correct a box later, call again with onlyChanges true; for an amended K-1, the whole K-1 with corrects true. Writes one fact under category 'k1'. Returns the entityId for record-k1-holding, the questions this K-1 still needs (openQuestions) what the return cannot take (notHandled), and the lines of other forms it leaves blank (partsNotHandled).",
  inputSchema: ingestScheduleK1Input,
  outputSchema: z.object({
    factKey: z.string(),
    entityId: z.string(),
    holdingKey: z.string(),
    askAgain: askAgainField,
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
    const { note, askAgain } = input.onlyChanges
      ? await recordChanges(ctx, k1)
      : await recordK1(ctx, k1, input);
    const { entityId, key } = k1;
    const progress = await k1ProgressOf(scope, { id: filingId, taxYear: input.year }, entityId);
    return {
      factKey: key,
      entityId,
      holdingKey: makeK1HoldingFactKey(entityId),
      askAgain,
      ...progress,
      note: [note, progress.note].filter((each) => each !== undefined).join(" ") || undefined,
    };
  },
});
