import { z } from "zod";
import { isBlank } from "./compareForms";
import { IngestQuestion } from "./ingestShared";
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
      "Only for a W-2c or a W-2 marked CORRECTED: the boxes where it prints 0 as the right amount, such as box2. A W-2c leaves a box blank when it did not change: pass 0 for that box and leave it out of zeroBoxes, and it keeps the amount of the W-2 it corrects.",
    ),
};

type Entry = { code?: string; label?: string };

/* A corrected box 12 or 14 lists only the codes that changed. */
const withEntriesOf = (recorded: unknown, entries: Entry[]): Entry[] => [
  ...((recorded ?? []) as Entry[]).filter(
    (old) => !entries.some(({ code, label }) => code === old.code && label === old.label),
  ),
  ...entries,
];

/* What recordDocument needs to know of a W-2 that corrects another one. */
export function changesOf(
  name: string,
  form: object,
  { corrected, zeroBoxes = [] }: FormInput & { zeroBoxes?: string[] },
): IngestedDocument["changes"] {
  if (!corrected) return undefined;
  const blank = Object.entries(form).flatMap(([box, value]) =>
    value === 0 && !zeroBoxes.includes(box) ? [box] : [],
  );
  const zeros = { zeroBoxes: [...zeroBoxes, ...blank] };
  const alone = new IngestQuestion(
    `${name}: it corrects a W-2 that is not recorded. Nothing was recorded. A W-2c prints only the boxes that changed, and this one shows nothing in ${blank.join(", ")}: record the W-2 that it corrects, then call again. If the form itself prints 0 there, call again with zeroBoxes: ${JSON.stringify(zeros.zeroBoxes)}. If you cannot tell, ask the user.`,
    `It shows nothing in ${blank.map((box) => box.replace("box", "box ")).join(", ")}. A W-2c shows only what changed, and the rest stays as on the W-2 that it corrects: add that W-2 too if it is not on the return.`,
    [{ label: "Those boxes are 0 on this form", input: zeros }],
  );
  return {
    over: (recorded, corrections) => {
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
