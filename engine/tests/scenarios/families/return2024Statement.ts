/* The page of a 2024 packet that is no IRS form: the payers that did not fit on Schedule B. */

import { drawLine, drawText, drawTextRight } from "../documents/draw.js";
import type { Packet } from "./return2024.js";
import { sumOf } from "./return2024Documents.js";
import { addPlainPage, amountText, type Book } from "./return2024Sheet.js";

const LEFT = 54;
const RIGHT = 558;
const SIZE = 9;

const STATEMENTS = {
  interestPayers: { title: "Part I, line 1: interest", number: 1 },
  dividendPayers: { title: "Part II, line 5: ordinary dividends", number: 2 },
};

/* The payers from `first` on, which Schedule B's last row refers to. */
export function drawPayerStatement(
  book: Book,
  { input, names, payers }: Packet,
  list: keyof typeof STATEMENTS,
  first: number,
): void {
  const rest = payers[list].slice(first);
  if (rest.length > 45) throw new Error("2024: one page of statement holds 45 payers");
  const { title, number } = STATEMENTS[list];
  const ctx = addPlainPage(book);
  drawText(ctx, `Schedule B (Form 1040) 2024 - Statement ${number}`, LEFT, 48, { size: 12 });
  drawText(ctx, names, LEFT, 70, { field: "recipient.name" });
  drawTextRight(ctx, input.taxpayer.ssn, RIGHT, 70, { field: "recipient.tin" });
  drawText(ctx, `${title} (continued)`, LEFT, 92);
  drawText(ctx, "Name of payer", LEFT, 116, { size: 8 });
  drawTextRight(ctx, "Amount", RIGHT, 116, { size: 8 });
  drawLine(ctx, LEFT, 128, RIGHT, 128);
  let top = 134;
  for (const [i, { name, amount }] of rest.entries()) {
    const path = `recurring_sources.${list}.${first + i}`;
    drawText(ctx, name, LEFT, top, { size: SIZE, field: `${path}.name` });
    drawTextRight(ctx, amountText(amount), RIGHT, top, { size: SIZE, field: `${path}.amount` });
    top += 13;
  }
  drawLine(ctx, LEFT, top + 2, RIGHT, top + 2);
  drawText(ctx, "Total to Schedule B", LEFT, top + 8);
  const field = `schedule_b.${list}.statementAmount`;
  drawTextRight(ctx, amountText(sumOf(rest)), RIGHT, top + 8, { size: SIZE, field });
}
