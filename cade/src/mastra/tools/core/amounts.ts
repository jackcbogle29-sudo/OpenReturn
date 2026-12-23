import { sum } from "@openreturn/engine";
import { z } from "zod";

/*
 * An amount that the paper prints on several lines. The model copies each one
 * and the tool adds them: the model does no arithmetic.
 */
export type Amounts = number | number[];

export const amountsOf = (amount: z.ZodType<number>): z.ZodType<Amounts> =>
  z
    .union([amount, z.array(amount)])
    .describe("One amount, or a list of the amounts as printed: the tool adds them");

export const added = (amounts: Amounts): number =>
  typeof amounts === "number" ? amounts : sum(...amounts);
