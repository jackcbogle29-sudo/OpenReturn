import { z } from "zod";
import { isBlank } from "./compareForms";
import { IngestQuestion, slugify } from "./ingestShared";
import type { FormInput, IngestedDocument } from "./recordDocument";

/*
 * A Form W-2c prints only the boxes that changed, each with the amount
 * "previously reported" and the right one next to it (IRS General Instructions
 * for Forms W-2 and W-2c). So its blank box keeps what the W-2 has. The right
 * amount can be 0 too, and a blank box is read as 0: only the form tells them apart.
 */
export const w2cField = {
  zeroBoxes: z
    .array(z.string())
    .optional()
    .describe(
      "Only for a W-2c, or a W-2 that corrects a recorded one: the boxes where it prints 0 as the right amount, such as box2. A W-2c leaves a box blank when it did not change: pass 0 for that box and leave it out of zeroBoxes, and it keeps the amount of the W-2 it corrects. When it takes away every mark of box 13, name box13 here. When it takes away an entry of box 12 or 14, pass that entry with amount 0.",
    ),
};

type Entry = { code?: string; label?: string; amount: number };

/* "CASDI" and "CA SDI" are one label. */
const nameOf = ({ code, label }: Entry): string => slugify(code ?? label ?? "").replace(/-/g, "");

/* A corrected box 12 or 14 lists only the entries that changed, one that is taken away with 0. */
function withEntriesOf(recorded: unknown, entries: Entry[]): Entry[] {
  const names = entries.map(nameOf);
  const others = ((recorded ?? []) as Entry[]).filter((old) => !names.includes(nameOf(old)));
  return [...others, ...entries.filter(({ amount }) => amount !== 0)];
}

const inWords = (boxes: string[]): string =>
  boxes.map((box) => box.replace("box", "box ")).join(", ");

/* What recordDocument needs to know of a W-2 that corrects another one. */
export function changesOf(
  name: string,
  form: object,
  { corrected, corrects, zeroBoxes = [] }: FormInput & { zeroBoxes?: string[] },
): IngestedDocument["changes"] {
  if (!corrected && !corrects) return undefined;
  const blank = Object.entries(form).flatMap(([box, value]) =>
    value === 0 && !zeroBoxes.includes(box) ? [box] : [],
  );
  const zeros = { zeroBoxes: [...zeroBoxes, ...blank] };
  const ask = (message: string, question: string, answers: IngestQuestion["answers"] = []) =>
    new IngestQuestion(
      `${name}: ${message} If the form itself prints 0 there, call again with zeroBoxes: ${JSON.stringify(zeros.zeroBoxes)}. If you cannot tell, ask the user.`,
      question,
      [...answers, { label: "The form prints 0 in each of these boxes", input: zeros }],
    );
  const alone = ask(
    `it corrects a W-2 that is not recorded. Nothing was recorded. A W-2c prints only the boxes that changed, and this one shows nothing in ${blank.join(", ")}: record the W-2 that it corrects, then call again.`,
    `It shows nothing in ${inWords(blank)}. A W-2c shows only what changed, and the rest stays as on the W-2 that it corrects: add that W-2 too if it is not on the return.`,
  );
  return {
    over: (recorded, corrections) => {
      if (!corrected) {
        /* The whole W-2 read again, or a W-2c read without its mark. */
        const emptied = blank.filter((box) => !isBlank(recorded[box]));
        if (emptied.length === 0) return corrections;
        throw ask(
          `it shows nothing in ${emptied.join(", ")}, and the recorded W-2 has amounts there. Nothing was recorded. If it is a W-2c, call again with corrected: true: those amounts then stay.`,
          `It shows nothing in ${inWords(emptied)}, and the W-2 on the return has amounts there. A W-2c shows only what changed.`,
          [{ label: "It is a W-2c: those amounts stay", input: { corrected: true } }],
        );
      }
      const printed = Object.entries(corrections).filter(
        ([field, value]) => !isBlank(value) || zeroBoxes.includes(field),
      );
      const values = printed.map(([field, value]) => [
        field,
        Array.isArray(value) ? withEntriesOf(recorded[field], value) : value,
      ]);
      return { ...recorded, ...Object.fromEntries(values) };
    },
    alone: blank.length > 0 ? alone : undefined,
  };
}
