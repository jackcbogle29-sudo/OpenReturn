/*
 * Documents reads all the 1099-B sales in a file together. Count first, without
 * asking for the trades. Each later answer covers at most 20 numbered rows.
 * Only a complete account goes to Cade, so identical lots in different parts
 * are two rows of one ingest call, not a repeat of an earlier call.
 */
import { PDFDocument } from "@cantoo/pdf-lib";
import { z } from "zod";
import { MAX_TRADES_PER_CALL } from "../../../cade/src/mastra/tools/ingest/ingest1099B";
import { slugify, statementFields } from "../../../cade/src/mastra/tools/ingest/ingestShared";
import {
  TradeInputSchema,
  type TradeInput,
} from "../../../cade/src/mastra/tools/ingest/ingestTrades";
import type { DesktopKernel } from "../kernel/types";
import type { NewReading } from "./documentShelf";
import type { LlmAttachment, ModelConfig } from "./llm";
import { callOneTool } from "./oneToolCall";
import { zodToParameters, type AgentTool } from "./tools";

const countSchema = z.object({
  accounts: z
    .array(
      z.object({
        year: statementFields.year,
        payer: statementFields.payer,
        accountNumber: statementFields.accountNumber,
        saleCount: z.number().int().positive(),
        totalProceeds: z.number().optional(),
        totalBasis: z.number().optional(),
      }),
    )
    .min(1),
});

const rowsSchema = z.object({
  payerTin: z.string().describe("Payer's TIN as printed on this 1099-B."),
  moreSales: z
    .boolean()
    .describe(
      "Does this account list any further sales after these rows? Check the following pages too.",
    ),
  accountNumber: statementFields.accountNumber,
  trades: z
    .array(
      TradeInputSchema.omit({ correctsTradeId: true }).extend({
        rowNumber: z
          .number()
          .int()
          .positive()
          .describe(
            "Position of this sale in this account, starting at 1 and continuing across pages and sections.",
          ),
      }),
    )
    .max(MAX_TRADES_PER_CALL),
});

type Account = z.infer<typeof countSchema>["accounts"][number];
type SortedForm = { reader: string; label: string; issuer: string; taxYear: number | null };
const is1099B = (form: SortedForm) =>
  form.reader === "ingest-1099-b" && !/1099[\s\p{Pd}]*DA\b/iu.test(form.label);

/* Keep the broker and at most the last four characters in the key, stable across readings. */
function accountKey(account: Account) {
  const suffix = account.accountNumber?.replace(/[^a-z0-9]/gi, "").slice(-4);
  return slugify([account.payer.name, suffix].join(" "));
}

/* A payer's whole TIN must agree. A mask on a later page is for the account only. */
const tinDigits = (value: string) => value.replace(/[\s\p{Pd}]/gu, "");

function sameAccount(first?: string, next?: string) {
  if (first === next) return true;
  if (!first || !next) return false;
  const compact = (value: string) => value.replace(/[\s\p{Pd}]/gu, "").toUpperCase();
  const left = compact(first);
  const right = compact(next);
  if (left.length !== right.length) return false;
  // Never equate two different full numbers just because their last four agree.
  const mask = /^[X*•]{3,}([A-Z0-9]{4,})$/;
  const suffix = mask.exec(right)?.[1];
  return left === right || (suffix !== undefined && left.endsWith(suffix));
}

function checkTotals(account: Account, trades: TradeInput[]) {
  const cents = (value: number) => Math.round(value * 100);
  if (
    account.totalProceeds !== undefined &&
    trades.reduce((sum, row) => sum + cents(row.proceeds), 0) !== cents(account.totalProceeds)
  ) {
    throw new Error("The proceeds do not match the statement.");
  }
  if (
    account.totalBasis !== undefined &&
    trades.reduce((sum, row) => sum + cents(row.costBasis ?? 0), 0) !== cents(account.totalBasis)
  ) {
    throw new Error("The basis does not match the statement.");
  }
}

const system = [
  "Read 1099-B sales in printed order. Leave out 1099-DA and section 1256 contracts.",
  "Only detail rows are sales. Exclude totals and duplicate copies from the count.",
  "Count separate rows even when they are identical. Never invent a missing value.",
].join(" ");

type SalesFile = {
  kernel: DesktopKernel;
  model: ModelConfig;
  attachment: LlmAttachment;
  reader: AgentTool;
  form: SortedForm;
  forms: SortedForm[];
  bytes: Uint8Array;
};

async function ask<Schema extends z.ZodType>(
  file: SalesFile,
  name: string,
  description: string,
  schema: Schema,
  prompt: string,
): Promise<z.infer<Schema>> {
  const raw = await callOneTool({
    kernel: file.kernel,
    model: file.model,
    attachment: file.attachment,
    system,
    prompt,
    requireComplete: true,
    tool: { name, description, parameters: zodToParameters(schema) },
  });
  return schema.parse(raw);
}

async function countSales(file: SalesFile, formCount: number) {
  const { attachment } = file;
  /* The sorter's page pictures may cover only the beginning of a PDF. */
  if (!attachment.isPdfNative && attachment.filename.toLowerCase().endsWith(".pdf")) {
    const pdf = await PDFDocument.load(file.bytes);
    if (pdf.getPageCount() > attachment.base64Pages.length) {
      throw new Error("This model did not receive all the PDF pages.");
    }
  }
  const { accounts } = await ask(
    file,
    "count_1099_b",
    "Count sales separately for each 1099-B account.",
    countSchema,
    "List every account with sales in file order, once each. Count the sales across pages and sections. Copy the account's total proceeds and total basis only if printed. Do not calculate them.",
  );
  const ambiguous = accounts.some(({ payer, accountNumber }, index) =>
    accounts.some(
      (other, otherIndex) =>
        otherIndex !== index &&
        tinDigits(payer.tin) === tinDigits(other.payer.tin) &&
        sameAccount(accountNumber, other.accountNumber),
    ),
  );
  if (
    accounts.length < formCount ||
    ambiguous ||
    new Set(accounts.map(accountKey)).size !== accounts.length
  ) {
    throw new Error("The accounts could not be told apart or one is missing.");
  }
  /* A mistaken count must not start an unbounded series of model calls. */
  const parts = accounts.reduce(
    (sum, account) => sum + Math.ceil(account.saleCount / MAX_TRADES_PER_CALL),
    0,
  );
  if (parts > 100) throw new Error("This statement needs more than 100 separate readings.");
  return accounts;
}

/* The sorter can name a 1099-B once for the file, or once for each account. */
export async function read1099B(file: SalesFile): Promise<NewReading[] | undefined> {
  const { reader, form } = file;
  if (!is1099B(form)) return undefined;
  const forms = file.forms.filter(is1099B);
  if (form !== forms[0]) return [];
  const readings: NewReading[] = [];
  let found = 0;
  let expected: number | undefined;
  try {
    const accounts = await countSales(file, forms.length);
    expected = accounts.reduce((sum, account) => sum + account.saleCount, 0);
    for (const [index, account] of accounts.entries()) {
      const { payer, year, accountNumber, saleCount } = account;
      const trades: TradeInput[] = [];
      while (trades.length < saleCount) {
        const start = trades.length + 1;
        const end = Math.min(saleCount, trades.length + MAX_TRADES_PER_CALL);
        const part = await ask(
          file,
          "read_1099_b_rows",
          "Read only the requested range of 1099-B sales.",
          rowsSchema,
          `For 1099-B account ${index + 1} in file order, return only rows ${start} through ${end}. Copy the account number if printed. Number sales from the first sale of this account, not the start of this part. Use the broker's section for term and basis reporting.`,
        );
        const matches = accounts.filter(
          (candidate) =>
            tinDigits(candidate.payer.tin) === tinDigits(part.payerTin) &&
            sameAccount(candidate.accountNumber, part.accountNumber),
        );
        if (matches.length !== 1 || matches[0] !== account)
          throw new Error("The account changed during the reading.");
        for (const { rowNumber, ...sale } of part.trades) {
          if (rowNumber !== trades.length + 1 || rowNumber > end)
            throw new Error("A sale was repeated or out of order.");
          trades.push(sale);
          found++;
        }
        if (trades.length !== end || (!part.moreSales && end < saleCount))
          throw new Error("The reading stopped early.");
        if (part.moreSales && end === saleCount)
          throw new Error("The statement shows more sales than the first count.");
      }
      checkTotals(account, trades);
      const input = reader.inputSchema.parse({
        payer,
        year,
        accountNumber,
        accountSlug: accountKey(account),
        form: "1099-B",
        trades,
        sourceNote: "Form 1099-B",
      }) as Record<string, unknown>;
      readings.push({
        toolName: reader.name,
        label: form.label,
        issuer: payer.name,
        taxYear: year,
        input,
        problem: null,
      });
    }
    return readings;
  } catch (err) {
    const count = expected === undefined ? String(found) : `${found} of ${expected}`;
    const reason =
      err instanceof Error && !(err instanceof SyntaxError) && !(err instanceof z.ZodError)
        ? err.message
        : "The reading was incomplete or cut off.";
    return [
      {
        toolName: reader.name,
        label: form.label,
        issuer: form.issuer,
        taxYear: form.taxYear,
        input: null,
        problem: `Found ${count} sales. ${reason} No 1099-B sales from this file were saved. Check the statement and try again.`,
      },
    ];
  }
}
