import { createTool } from "@mastra/core/tools";
import {
  getForm1099SFacts,
  isForm1099SFactKey,
  isReplacedSale,
  type TaxFactRow,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { listFacts, newestFacts, recordPlannedFacts } from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { requireUserContext } from "../core/userContext";
import { factRow } from "../ingest/ingestShared";
import {
  givenSaleId,
  keysOfSale,
  refuse,
  salesOnReturn,
  takenBack,
} from "./realEstateSaleIdentity";

/* The facts that take a Form 1099-S or a sale, readable or not, off the return. */
export function takeBackRows(formOrSale: string, rows: readonly TaxFactRow[]) {
  const facts = newestFacts(rows);
  const sales = salesOnReturn(facts);
  if (isForm1099SFactKey(formOrSale)) {
    const sale = sales.find(({ forms }) => forms.includes(formOrSale));
    if (sale !== undefined) {
      refuse(
        `The sale ${sale.saleId} names this form: record that sale again without it, or take the sale back first.`,
      );
    }
    const forms = getForm1099SFacts(facts);
    if (!forms.has(formOrSale)) refuse(`No Form 1099-S is recorded as ${formOrSale}.`);
    return facts.filter(({ key }) => key === formOrSale).map(takenBack);
  }
  const keys = keysOfSale(givenSaleId(formOrSale));
  const ofThisSale = facts.filter(({ key, value }) => keys.includes(key) && !isReplacedSale(value));
  if (ofThisSale.length === 0) {
    const recorded = [...new Set(sales.map(({ saleId }) => saleId))].join(", ") || "none";
    refuse(`No sale is recorded as ${formOrSale} (recorded: ${recorded}).`);
  }
  return ofThisSale.map(takenBack);
}

export const takeBackRealEstateSale = createTool({
  id: "take-back-real-estate-sale",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Take a Form 1099-S or a real estate sale off the return: a form that was read twice or is not this return's, or a sale recorded twice or by mistake. Only after the user confirmed it. A form that no other sale names then asks for its sale again. To change an answer about a sale, use record-real-estate-sale instead.",
  inputSchema: z.object({
    year: z.number().int(),
    formOrSale: z.string().describe("The factKey of the Form 1099-S, or the saleId of the sale"),
    reason: z.string().describe("Why it is not on this return, in the user's words"),
  }),
  outputSchema: z.object({ takenBack: z.array(z.string()) }),
  execute: async (input, context) => {
    const { scope, userId, filingId } = await requireUserContext(context);
    const { year, reason } = input;
    const ctx = { scope, userId, filingId, year, sourceNote: reason };
    const { facts } = await recordPlannedFacts(scope, async () => {
      const recorded = await listFacts(scope, { taxYear: year, limit: null });
      const rows = takeBackRows(input.formOrSale, recorded);
      return { facts: rows.map((row) => factRow(ctx, row)) };
    });
    return { takenBack: facts.map(({ key }) => key) };
  },
});
