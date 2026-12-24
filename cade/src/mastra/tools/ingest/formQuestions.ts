import type { TaxFactRow } from "@openreturn/engine/facts";
import {
  amountsIn,
  differences,
  isMarkedCorrected,
  isObject,
  isSame,
  saysWhose,
} from "./compareForms";
import { IngestQuestion, ownNumber, type FactInput } from "./ingestShared";
import type { IngestedDocument, Search } from "./placeDocument";

/* What placeDocument asks when code cannot tell which form a document is: for Cade, and for a person. */

/* How a call says that its form is another one. */
export const howToAdd = (
  { onlyOne, eachIsAForm }: IngestedDocument,
  number: number,
  form: string,
): string =>
  onlyOne ??
  `If it is another form${form}, call again with anotherForm: ${number}${eachIsAForm ? " and only the entries that are" : ""}.`;

/*
 * "box1", "box2": the fields that differ from a recorded form. Names only: a
 * value can hold an SSN. `valueOver`: what a fact would hold in a row's place.
 */
export function whatDiffers(
  { document, given }: Search,
  form: TaxFactRow[],
  valueOver: (fact: FactInput, row: TaxFactRow) => unknown,
): string[] {
  const fields = form.flatMap((row, index) => {
    const byKey = given.find((fact) => fact.key === row.key);
    const fact = byKey ?? (document.onlyOne ? undefined : given[index]);
    if (fact === undefined) return [];
    const value = valueOver(fact, row);
    if (isObject(row.value) && isObject(value)) return differences(row.value, value);
    return isSame(row.value, value) ? [] : [row.key.split(".").at(-1)!];
  });
  if (document.isRecord && form.length !== given.length) fields.push("rows");
  return [...new Set(fields)].filter((field) => !/^(corrected|amendedK1)$/.test(field));
}

/* "box2a" is "box 2a", "accountNumber" is "account number". */
const inWords = (field: string): string => field.replace(/_?([A-Z]|\d+)|_/g, " $1").toLowerCase();

const DOLLARS = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/* How a person knows a form: "$61,000.00, marked CORRECTED". */
function looksOf(values: unknown[]): string {
  const [amount] = values.flatMap(amountsIn);
  const mark = values.some(isMarkedCorrected) ? ", marked CORRECTED" : "";
  return `${amount === undefined ? "no amount" : DOLLARS.format(amount)}${mark}`;
}

/* A recorded form that a form of the call can be, and the fields that differ. */
export interface Doubt {
  form: TaxFactRow[];
  differs: string[];
}

interface RecordedForm {
  key: string;
  source: string;
  looks: string;
  differs: string[];
}

/*
 * Each recorded form in doubt once, the one that differs least first. A bond's id
 * is its CUSIP, so the one under an entry's own key comes before another with its amounts.
 */
function recordedForms({ document, given }: Search, doubts: Doubt[]): RecordedForm[] {
  const { eachIsAForm, whose } = document;
  const isOwn = ({ form }: Doubt) =>
    eachIsAForm === true && given.some((fact) => fact.key === form[0].key);
  const sorted = [...doubts].sort(
    (one, other) =>
      Number(isOwn(other)) - Number(isOwn(one)) || one.differs.length - other.differs.length,
  );
  const keys = sorted.map(({ form }) => form[0].key);
  return sorted
    .filter((_, index) => keys.indexOf(keys[index]) === index)
    .map(({ form, differs }) => {
      const [{ key, sourceNote }] = form;
      /* A bond's note ends in its row. */
      const source = (sourceNote ?? key).replace(/, row \d+\)$/, ")");
      return {
        key,
        source: [source, whose?.(key)].filter((part) => part !== undefined).join(", "),
        looks: looksOf(form.map((row) => row.value)),
        differs,
      };
    });
}

/* Is it one of these forms, or does it correct one? */
export function questionAbout(found: Search, number: number, doubts: Doubt[]): IngestQuestion {
  const { document, given, rows } = found;
  const { changes, eachIsAForm, name, onlyOne } = document;
  const looks = looksOf(given.map((fact) => fact.value));
  const recorded = recordedForms(found, doubts);
  const keys = recorded.map(({ key }) => key);
  const isOriginal =
    !given.some((fact) => isMarkedCorrected(fact.value)) &&
    rows.some((row) => keys.includes(row.key) && isMarkedCorrected(row.value));
  const eachSpouse =
    document.eachSpouse && saysWhose(given)
      ? "If each spouse got a form, and the one on file is the other spouse's, this is another form"
      : undefined;
  const hints = [
    eachSpouse && `${eachSpouse}.`,
    `Leave it out if it is the same paper${isOriginal ? ", or the one that a corrected form replaced" : ""}.`,
    changes?.alone?.question ??
      (changes && "Where this one shows nothing, the form that it corrects stays as it is."),
    onlyOne,
  ].filter((hint) => hint);
  const list = recorded.map((each) => {
    const differs = each.differs.map(inWords).join(", ") || "nothing";
    return `${each.source} (${each.looks}; different: ${differs})`;
  });
  const anotherForm = { label: "It is another form", input: { anotherForm: ownNumber() } };
  /* A correction of one entry of a document is a correction of them all. */
  const correctable = eachIsAForm ? recorded.slice(0, 1) : recorded;
  return new IngestQuestion(
    [
      `${name}: a form like it is already recorded. Nothing was recorded. On file:`,
      ...recorded.map(
        ({ key, source, looks: looksLike, differs }) =>
          `- ${key} (${source}; ${looksLike}). Different: ${differs.join(", ") || "nothing"}.`,
      ),
      ...(eachSpouse ? [`${eachSpouse}: call again with anotherForm: ${number}.`] : []),
      `If this is one of these read again, or the original of a corrected one, leave it out. If it corrects or completes one, call again with that one's key: corrects: "${keys[0]}". ${howToAdd(document, number, "")} If you cannot tell, ask the user.`,
    ].join("\n"),
    `This form (${looks}) is like ${list.length === 1 ? "one" : list.length} on the return: ${[`${list.join("; ")}.`, ...hints].join(" ")}`,
    [
      ...correctable.map((each) => ({
        label:
          correctable.length === 1
            ? "It corrects that one"
            : `It corrects this one: ${each.source} (${each.looks})`,
        input: { corrects: each.key },
      })),
      ...(changes?.alone?.answers ?? (onlyOne ? [] : [anotherForm])),
    ],
  );
}

/* A form that somebody took off the return comes again: an IRA's K-1, a sale of an LLC. */
export function questionAboutTakenBack(
  { name }: IngestedDocument,
  { sourceNote }: TaxFactRow,
  number: number,
): IngestQuestion {
  const why = `was recorded and then taken off the return (${sourceNote ?? "no source note"})`;
  return new IngestQuestion(
    `${name}: this form ${why}. Nothing was recorded. Leave it out, unless the user says that it belongs on the return after all: then call again with anotherForm: ${number}.`,
    `This form ${why}.`,
    [{ label: "Put it back", input: { anotherForm: ownNumber() } }],
  );
}
