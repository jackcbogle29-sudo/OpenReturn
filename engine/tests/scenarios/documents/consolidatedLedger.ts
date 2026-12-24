/*
 * A consolidated Form 1099 as a line printer sets it: typewriter type, black
 * bars, grey bands. The sales come first, then the stock-plan supplement, the
 * boxes of each form, and the payments by kind. It prints only the boxes that
 * have an amount, one adjustment column with the letters W and D, and a loss
 * in parentheses.
 */

import { StandardFonts, rgb } from "@cantoo/pdf-lib";
import type { Form8949Box } from "../../../src/facts/index.js";
import {
  cellWidth,
  drawCell,
  drawTable,
  makeRoom,
  numberPages,
  paragraph,
  type Cell,
  type Column,
  type Flow,
  type Look,
  type Row,
} from "./brokerPages.js";
import {
  boxLetter,
  form8949Part,
  isBasisReported,
  planAmounts,
  rowsOfBox,
  saleRows,
  totalsOfRows,
  tradeText,
  unitsCell,
  type Printed,
  type SaleAmounts,
  type SaleRow,
} from "./brokerSales.js";
import {
  FURNISHED,
  NOT_FURNISHED,
  dividendLines,
  dividendPaymentRows,
  interestLines,
  interestPaymentRows,
  paymentTotals,
  statementDate,
  type BoxLine,
  type ConsolidatedValue,
  type PaymentRow,
} from "./consolidated1099.js";
import { drawBox, drawLine, drawTextRight, fmtMoney, type Ctx } from "./draw.js";
import type { DocumentParties, DrawLayout } from "./layout.js";

const X0 = 30;
const X1 = 582;
const LOOK: Look = {
  x: X0,
  size: 6.2,
  lead: 8.6,
  titleSize: 7.5,
  headFill: rgb(0.12, 0.12, 0.12),
  headColor: rgb(1, 1, 1),
  band: rgb(0.92, 0.92, 0.92),
};

/* "(1,234.56)" is less than zero. */
const signed = (amount: number) => (amount < 0 ? `(${fmtMoney(-amount)})` : `${fmtMoney(amount)} `);

const money = (printed: Printed | undefined, blank = ""): Cell => {
  if (printed === undefined) return blank;
  const text = signed(printed.amount);
  // The space that keeps the digits in line is not part of the value.
  return text.endsWith(" ")
    ? [{ text: text.trimEnd(), field: printed.field }, " "]
    : { text, field: printed.field };
};

/* Every page has the whole head: this statement has no first page of its own kind. */
function drawHead(
  ctx: Ctx,
  value: ConsolidatedValue,
  { issuer, recipient }: DocumentParties,
  taxYear: number,
): number {
  const at = (cell: Cell, xPos: number, yPos: number, width: number, size = 7, bold = false) =>
    drawCell(ctx, cell, xPos, yPos, width, { size, bold });
  at({ text: value.payerName, field: "issuer.name" }, X0, 34, 250, 9, true);
  at({ text: issuer.street, field: "issuer.street" }, X0, 46, 250);
  at({ text: issuer.cityStateZip, field: "issuer.cityStateZip" }, X0, 55, 250);
  at(["PAYER TIN ", { text: value.payerTin, field: "issuer.tin" }], X0, 64, 120);
  if (issuer.phone) {
    at(["TEL ", { text: issuer.phone, field: "issuer.phone" }], X0 + 124, 64, 126);
  }
  at(`${taxYear} CONSOLIDATED FORM 1099`, 300, 34, 190, 9, true);
  at({ text: recipient.name, field: "recipient.name" }, 300, 46, 282);
  at({ text: recipient.street, field: "recipient.street" }, 300, 55, 282);
  at({ text: recipient.cityStateZip, field: "recipient.cityStateZip" }, 300, 64, 282);
  drawLine(ctx, X0, 75, X1, 75, { thickness: 2 });
  at(
    ["ACCOUNT NUMBER ", { text: value.accountNumber, field: "accountNumber" }],
    X0,
    79,
    250,
    7,
    true,
  );
  at(["RECIPIENT TIN ", { text: recipient.tin, field: "recipient.tin" }], 300, 79, 130, 7, true);
  const made: Cell = ["DATE ", statementDate(value, taxYear)];
  drawCell(ctx, made, X1 - 100, 79, 100, { size: 7, right: true });
  if (value.corrected) {
    drawTextRight(ctx, "** CORRECTED **", X1, 22, { size: 9, bold: true, field: "corrected" });
  }
  drawLine(ctx, X0, 89, X1, 89, { thickness: 0.5 });
  return 98;
}

const SALE_COLUMNS: Column[] = [
  { head: "1A DESCRIPTION", width: 136 },
  { head: "\nCUSIP", width: 40 },
  { head: "\nSYMBOL", width: 28 },
  { head: "1B\nACQUIRED", width: 44 },
  { head: "1C\nSOLD", width: 44 },
  { head: "\nQUANTITY", width: 48, right: true },
  { head: "1D\nPROCEEDS", width: 52, right: true },
  { head: "1E COST OR\nOTHER BASIS", width: 52, right: true },
  { head: "1F MKT DISC (D)\n1G WASH SALE (W)", width: 62, right: true },
  { head: "GAIN OR\n(LOSS)", width: 50, right: true },
];

/* "612.40 W" */
const adjustment = (printed: Printed | undefined, letter: string): Cell =>
  printed === undefined || printed.amount === 0
    ? ""
    : [{ text: fmtMoney(printed.amount), field: printed.field }, ` ${letter}`];

/* The row of a lot or of a total. A second adjustment goes on a line of its own. */
function amountRows(row: Row, amounts: SaleAmounts, blank = ""): Row[] {
  const [first = "", second] = [
    adjustment(amounts.marketDiscount, "D"),
    adjustment(amounts.washSale, "W"),
  ].filter((cell) => cell !== "");
  const cells = [
    ...row.cells,
    money(amounts.proceeds),
    money(amounts.basis, blank),
    first,
    money(amounts.gain, blank),
  ];
  const rest = second === undefined ? [] : [{ cells: [...Array<Cell>(8).fill(""), second] }];
  return [{ ...row, cells }, ...rest.map((next) => ({ ...next, total: row.total }))];
}

/* A name too long for its column stands on its own line over the row. */
function lotRow(ctx: Ctx, row: SaleRow, columns: Column[], cells: Cell[]): Row {
  const name = tradeText(row.sale, row.index, "description");
  const isLong = cellWidth(ctx, name, LOOK.size) > columns[0]!.width * 1.1;
  return isLong ? { over: name, cells: ["", ...cells] } : { cells: [name, ...cells] };
}

function drawSales(flow: Flow, rows: SaleRow[]) {
  const boxes = ["partI.boxA", "partI.boxB", "partII.boxD", "partII.boxE"] as const;
  const present = boxes.filter((box) => rowsOfBox(rows, box).length > 0);
  const total = (label: string, name: string, ...of: Form8949Box[]): Row[] =>
    amountRows(
      { cells: [label, "", "", "", "", ""], total: true },
      totalsOfRows(rowsOfBox(rows, ...of), name),
    );
  present.forEach((box, index) => {
    const letter = boxLetter(box);
    const term = box.startsWith("partII.") ? "LONG TERM" : "SHORT TERM";
    const covered = isBasisReported(box);
    drawTable(
      flow,
      LOOK,
      {
        text: `1099-B  ${term} - ${covered ? "COVERED, BASIS REPORTED TO IRS" : "NONCOVERED, BASIS NOT REPORTED TO IRS"} - ${form8949Part(box).toUpperCase()}, BOX ${letter}`,
      },
      SALE_COLUMNS,
      [
        ...rowsOfBox(rows, box).flatMap((row) =>
          amountRows(
            lotRow(flow.ctx, row, SALE_COLUMNS, [
              tradeText(row.sale, row.index, "cusip"),
              tradeText(row.sale, row.index, "symbol"),
              tradeText(row.sale, row.index, "dateAcquired"),
              tradeText(row.sale, row.index, "dateSold"),
              unitsCell(row.sale, row.index, 4),
            ]),
            row.amounts,
            row.sale.stockPlan ? "SEE PLAN " : "N/A ",
          ),
        ),
        ...total(`SUBTOTAL BOX ${letter}`, `box${letter}`, box),
        ...(index === present.length - 1
          ? [
              ...total("TOTAL SHORT TERM", "short", "partI.boxA", "partI.boxB"),
              ...total("TOTAL LONG TERM", "long", "partII.boxD", "partII.boxE"),
              ...total("TOTAL ALL SALES", "all", ...boxes),
            ]
          : []),
      ],
    );
  });
}

const PLAN_COLUMNS: Column[] = [
  { head: "DESCRIPTION", width: 138 },
  { head: "PLAN", width: 26 },
  { head: "\nACQUIRED", width: 44 },
  { head: "\nSOLD", width: 44 },
  { head: "\nQUANTITY", width: 48, right: true },
  { head: "\nPROCEEDS", width: 52, right: true },
  { head: "1099-B\nBASIS", width: 52, right: true },
  { head: "INCOME ON\nFORM W-2", width: 50, right: true },
  { head: "ADJUSTED\nBASIS", width: 52, right: true },
  { head: "ADJUSTED\nGAIN/(LOSS)", width: 50, right: true },
];

function drawPlan(flow: Flow, rows: SaleRow[]) {
  drawTable(
    flow,
    LOOK,
    {
      text: "STOCK PLAN SUPPLEMENT - NOT REPORTED TO IRS",
      note: "Your employer reports the income of these lots on Form W-2. The basis on Form 1099-B does not include it; the adjusted basis does. Use the adjusted basis to figure the gain or loss on Form 8949.",
    },
    PLAN_COLUMNS,
    rows.map((row) => {
      const { sale, index, amounts } = row;
      const plan = planAmounts(sale, index);
      return lotRow(flow.ctx, row, PLAN_COLUMNS, [
        { text: sale.stockPlan!, field: `sales.${index}.stockPlan` },
        tradeText(sale, index, "dateAcquired"),
        tradeText(sale, index, "dateSold"),
        unitsCell(sale, index, 4),
        money(amounts.proceeds),
        money(amounts.basis, "N/A "),
        money(plan.income, "N/A "),
        money(plan.adjustedBasis, "N/A "),
        money(plan.gain, "N/A "),
      ]);
    }),
  );
}

/* One line for each box with a value, the dots running to the amount. */
function drawBoxes(flow: Flow, title: string, lines: BoxLine[]) {
  const held = lines.filter((line) => line.value !== undefined);
  const width = X1 - X0;
  const drawBar = (text: string) => {
    drawBox(flow.ctx, X0 - 2, flow.y, width + 4, 11, { fill: LOOK.headFill });
    const opts = { size: 7, bold: true, color: LOOK.headColor };
    drawCell(flow.ctx, text, X0, flow.y + 2, width, opts);
    flow.y += 15;
  };
  makeRoom(flow, 40);
  drawBar(title);
  for (const { number, caption, value } of held) {
    if (makeRoom(flow, 10)) drawBar(`${title} (continued)`);
    const opts = { size: 7.5, bold: caption === "Federal income tax withheld" };
    const cell = value && "amount" in value ? money(value) : [value!, " "];
    const label = `BOX ${number.padEnd(3)} ${caption} `;
    const free = 390 - cellWidth(flow.ctx, cell, opts.size);
    const dots = Math.floor(free / cellWidth(flow.ctx, ".", opts.size)) - label.length - 1;
    drawCell(flow.ctx, label + ".".repeat(Math.max(dots, 0)), X0, flow.y, 390, opts);
    drawCell(flow.ctx, cell, X0, flow.y, 390, { ...opts, right: true });
    flow.y += 10;
  }
  if (held.length === 0) {
    drawCell(flow.ctx, "NO REPORTABLE AMOUNTS", X0, flow.y, width, { size: 7.5 });
    flow.y += 10;
  }
  flow.y += 10;
}

const PAYMENT_COLUMNS: Column[] = [
  { head: "DATE", width: 56 },
  { head: "TYPE", width: 130 },
  { head: "DESCRIPTION", width: 220 },
  { head: "CUSIP", width: 60 },
  { head: "AMOUNT", width: 90, right: true },
];

function drawPayments(flow: Flow, title: string, rows: PaymentRow[], path: string) {
  if (rows.length === 0) return;
  const totals = paymentTotals(rows, path);
  const kinds = [...new Set(rows.map((row) => row.payment.kind))];
  drawTable(
    flow,
    LOOK,
    { text: title },
    PAYMENT_COLUMNS,
    kinds.flatMap((kind, index) => [
      ...rows
        .filter((row) => row.payment.kind === kind)
        .map(({ payment, path: at, label }) => ({
          cells: [
            { text: payment.date, field: `${at}.date` },
            label.toUpperCase(),
            { text: payment.description, field: `${at}.description` },
            payment.cusip === undefined ? "" : { text: payment.cusip, field: `${at}.cusip` },
            money({ amount: payment.amount, field: `${at}.amount` }),
          ],
        })),
      {
        cells: ["", totals[index]!.label.toUpperCase(), "", "", money(totals[index])],
        total: true,
      },
    ]),
  );
}

export const consolidatedLedger: DrawLayout<ConsolidatedValue> = (ctx, value, parties, taxYear) => {
  const { doc } = ctx.page;
  const typed: Ctx = {
    ...ctx,
    reg: doc.embedStandardFont(StandardFonts.Courier),
    bold: doc.embedStandardFont(StandardFonts.CourierBold),
    italic: doc.embedStandardFont(StandardFonts.CourierOblique),
  };
  const flow: Flow = { ctx: typed, y: 0, head: () => drawHead(typed, value, parties, taxYear) };
  flow.y = flow.head();
  const rows = saleRows(value.sales ?? []);
  if (rows.length > 0) drawSales(flow, rows);
  const planRows = rows.filter((row) => row.sale.stockPlan !== undefined);
  if (planRows.length > 0) drawPlan(flow, planRows);
  drawBoxes(
    flow,
    `${taxYear} FORM 1099-DIV  DIVIDENDS AND DISTRIBUTIONS  OMB NO. 1545-0110`,
    dividendLines(value),
  );
  drawBoxes(
    flow,
    `${taxYear} FORM 1099-INT  INTEREST INCOME  OMB NO. 1545-0112`,
    interestLines(value),
  );
  const dividends = dividendPaymentRows(value);
  drawPayments(flow, "1099-DIV PAYMENT DETAIL", dividends, "dividendPayments");
  const interest = interestPaymentRows(value);
  drawPayments(flow, "1099-INT PAYMENT DETAIL", interest, "interestPayments");
  const wide = { x: X0, width: X1 - X0, size: 6.2 };
  makeRoom(flow, 50);
  if (rows.length > 0) {
    paragraph(
      flow,
      `Form 1099-B, Proceeds From Broker and Barter Exchange Transactions, ${taxYear}, OMB No. 1545-0715. Federal income tax withheld on sales (box 4): none. N/A: not available. SEE PLAN: see the stock plan supplement.`,
      wide,
    );
    flow.y += 3;
  }
  paragraph(flow, `COPY B FOR RECIPIENT. ${FURNISHED}`, { ...wide, bold: true });
  flow.y += 3;
  paragraph(flow, NOT_FURNISHED, wide);
  numberPages(flow, (page, text) => drawTextRight(page, text.toUpperCase(), X1, 34, { size: 7.5 }));
};
