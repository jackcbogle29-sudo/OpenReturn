/*
 * A consolidated Form 1099 as clearing firms print it: a summary page with the
 * boxes of each form, then the payments, the sales in four groups, and the
 * stock-plan supplement, each part on its own page. Boxes with no amount print 0.00.
 */

import type { Form8949Box } from "../../../src/facts/index.js";
import {
  drawCell,
  drawTable,
  makeRoom,
  numberPages,
  paragraph,
  startPage,
  type Cell,
  type Column,
  type Flow,
  type Look,
  type Part,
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
  type BrokerBox,
  type ConsolidatedValue,
  type PaymentRow,
} from "./consolidated1099.js";
import {
  SHADE,
  drawBox,
  drawLine,
  drawText,
  drawTextCenter,
  drawTextRight,
  fmtMoney,
  type Ctx,
} from "./draw.js";
import type { DocumentParties, DrawLayout } from "./layout.js";

const X0 = 30;
const X1 = 582;
const X_MID = 306;
const LOOK: Look = { x: X0, size: 6.5, lead: 8.5, titleSize: 8.5, rule: SHADE };

const money = (printed: Printed | undefined, blank = ""): Cell =>
  printed === undefined ? blank : { text: fmtMoney(printed.amount), field: printed.field };

/* The band at the top of the first page: who paid, whose account, which year. */
function drawFirstHead(
  ctx: Ctx,
  value: ConsolidatedValue,
  { issuer, recipient }: DocumentParties,
  taxYear: number,
): number {
  drawBox(ctx, X0, 40, X1 - X0, 92, { fill: SHADE, borderWidth: 1 });
  const at = (cell: Cell, xPos: number, yPos: number, width: number, size = 7.5, bold = false) =>
    drawCell(ctx, cell, xPos, yPos, width, { size, bold });
  at({ text: value.payerName, field: "issuer.name" }, 36, 45, 190, 11, true);
  at({ text: issuer.street, field: "issuer.street" }, 36, 61, 190);
  at({ text: issuer.cityStateZip, field: "issuer.cityStateZip" }, 36, 71, 190);
  if (issuer.phone) {
    at(["Customer service: ", { text: issuer.phone, field: "issuer.phone" }], 36, 81, 190);
  }
  at(["PAYER'S TIN: ", { text: value.payerTin, field: "issuer.tin" }], 36, 118, 190);
  at("Tax Information", 240, 45, 190, 11, true);
  at(["Account ", { text: value.accountNumber, field: "accountNumber" }], 240, 61, 190, 8, true);
  at({ text: recipient.name, field: "recipient.name" }, 240, 77, 190, 8.5);
  at({ text: recipient.street, field: "recipient.street" }, 240, 88, 190, 8.5);
  at({ text: recipient.cityStateZip, field: "recipient.cityStateZip" }, 240, 99, 190, 8.5);
  at(["RECIPIENT'S TIN: ", { text: recipient.tin, field: "recipient.tin" }], 240, 118, 190);
  drawTextRight(ctx, String(taxYear), X1 - 8, 44, { size: 20, bold: true });
  const made: Cell = ["Statement date: ", statementDate(value, taxYear)];
  drawCell(ctx, made, X1 - 208, 70, 200, { size: 7.5, right: true });
  drawTextRight(ctx, "Copy B for recipient", X1 - 8, 118, { size: 7.5 });
  if (value.corrected) {
    drawTextRight(ctx, "CORRECTED", X1 - 8, 84, { size: 13, bold: true, field: "corrected" });
  }
  return 142;
}

function drawNextHead(ctx: Ctx, value: ConsolidatedValue, taxYear: number, title: string): number {
  drawText(ctx, value.payerName, X0, 38, { size: 8.5, bold: true, field: "issuer.name" });
  drawText(ctx, String(taxYear), X0, 50, { size: 8.5 });
  drawTextCenter(ctx, title, X_MID, 50, { size: 9.5, bold: true });
  const account: Cell = ["Account ", { text: value.accountNumber, field: "accountNumber" }];
  drawCell(ctx, account, 420, 38, X1 - 420, { size: 8, right: true });
  const made: Cell = [value.corrected ? "Corrected " : "", statementDate(value, taxYear)];
  drawCell(ctx, made, X1 - 150, 50, 150, { size: 8, right: true });
  drawLine(ctx, X0, 63, X1, 63, { thickness: 1 });
  return 72;
}

const ZERO: Part = { text: "0.00", field: "printed.zero" };

/* One form of the summary: its name, its OMB number and every box. */
function drawForm(ctx: Ctx, xPos: number, yTop: number, name: [string, string], lines: BoxLine[]) {
  const width = 266;
  drawText(ctx, name[0], xPos, yTop, { size: 8, bold: true });
  drawTextRight(ctx, `OMB No. ${name[1]}`, xPos + width, yTop + 2, { size: 5.5 });
  drawLine(ctx, xPos, yTop + 12, xPos + width, yTop + 12, { thickness: 1 });
  lines.forEach((line, index) => {
    const yPos = yTop + 17 + index * 10.5;
    // "Federal income tax withheld" stands out: IRS Publication 1179.
    const bold = line.number === "4";
    drawText(ctx, `${line.number}- ${line.caption}`, xPos, yPos, { size: 7, bold });
    const { value } = line;
    const cell = value && "amount" in value ? money(value) : (value ?? (line.isText ? "" : ZERO));
    const xValue = line.isText ? 140 : 196;
    drawCell(ctx, cell, xPos + xValue, yPos, width - xValue, { size: 7, bold, right: true });
  });
  return yTop + 17 + lines.length * 10.5;
}

const amountCells = (amounts: SaleAmounts): Cell[] => [
  money(amounts.proceeds),
  money(amounts.basis),
  money(amounts.marketDiscount),
  money(amounts.washSale),
  money(amounts.gain),
];

const SUMMARY_COLUMNS: Column[] = [
  { head: "Term", width: 72 },
  { head: "Form 8949 type", width: 148 },
  { head: "Proceeds", width: 68, right: true },
  { head: "Cost basis", width: 68, right: true },
  { head: "Market\ndiscount", width: 60, right: true },
  { head: "Wash sale loss\ndisallowed", width: 66, right: true },
  { head: "Net gain\nor loss(-)", width: 74, right: true },
];

function drawSalesSummary(flow: Flow, rows: SaleRow[]) {
  const group = (term: string, box: BrokerBox): Row => {
    const letter = boxLetter(box);
    const type = `${letter} (basis ${isBasisReported(box) ? "" : "not "}reported to the IRS)`;
    const totals = totalsOfRows(rowsOfBox(rows, box), `box${letter}`);
    return { cells: [term, type, ...amountCells(totals)] };
  };
  const total = (label: string, name: string, boxes: Form8949Box[]): Row => ({
    cells: ["", label, ...amountCells(totalsOfRows(rowsOfBox(rows, ...boxes), name))],
    total: true,
  });
  drawTable(
    flow,
    { ...LOOK, size: 7, lead: 10.5, rule: undefined },
    {
      text: "SUMMARY OF PROCEEDS, GAINS & LOSSES (FORM 1099-B, OMB No. 1545-0715)",
      note: "Report each sale from the detail pages. A total is blank when the basis of a lot in it is not known.",
    },
    SUMMARY_COLUMNS,
    [
      group("Short", "partI.boxA"),
      group("Short", "partI.boxB"),
      total("Total short-term", "short", ["partI.boxA", "partI.boxB"]),
      group("Long", "partII.boxD"),
      group("Long", "partII.boxE"),
      total("Total long-term", "long", ["partII.boxD", "partII.boxE"]),
      total("Grand total", "all", ["partI.boxA", "partI.boxB", "partII.boxD", "partII.boxE"]),
      { cells: ["", "4- Federal income tax withheld", ZERO], total: true },
    ],
  );
}

const PAYMENT_COLUMNS: Column[] = [
  { head: "Security description", width: 240 },
  { head: "CUSIP", width: 66 },
  { head: "Date", width: 60 },
  { head: "Amount", width: 74, right: true },
  { head: " Transaction type", width: 116 },
];

function drawPayments(flow: Flow, rows: PaymentRow[], path: string) {
  drawTable(flow, LOOK, { text: "Payments by security" }, PAYMENT_COLUMNS, [
    ...rows.map(({ payment, path: at, label }) => ({
      cells: [
        { text: payment.description, field: `${at}.description` },
        payment.cusip === undefined ? "" : { text: payment.cusip, field: `${at}.cusip` },
        { text: payment.date, field: `${at}.date` },
        money({ amount: payment.amount, field: `${at}.amount` }),
        ` ${label}`,
      ],
    })),
    ...paymentTotals(rows, path).map((total) => ({
      cells: ["", "", "", money(total), ` ${total.label}`],
      total: true,
    })),
  ]);
}

const SALE_COLUMNS: Column[] = [
  { head: "1c- Date sold\nor disposed", width: 56 },
  { head: "Quantity", width: 62, right: true },
  { head: "1b- Date\nacquired", width: 52, right: true },
  { head: "1d- Proceeds", width: 64, right: true },
  { head: "1e- Cost or\nother basis", width: 66, right: true },
  { head: "1f- Accrued\nmkt. discount", width: 58, right: true },
  { head: "1g- Wash sale\nloss disallowed", width: 62, right: true },
  { head: "Gain\nor loss(-)", width: 62, right: true },
  { head: "  Additional\n  information", width: 74 },
];

/* "TARNWICK ROBOTICS CORP COM / CUSIP: 00000T101 / Symbol: TRWK" */
function propertyLine({ sale, index }: SaleRow): Part[] {
  const cusip = tradeText(sale, index, "cusip");
  const symbol = tradeText(sale, index, "symbol");
  return [
    tradeText(sale, index, "description"),
    ...(cusip === "" ? [] : [" / CUSIP: ", cusip]),
    ...(symbol === "" ? [] : [" / Symbol: ", symbol]),
  ];
}

function saleRow(row: SaleRow): Row {
  const { sale, index, amounts } = row;
  return {
    over: propertyLine(row),
    cells: [
      tradeText(sale, index, "dateSold"),
      unitsCell(sale, index, 3),
      tradeText(sale, index, "dateAcquired"),
      money(amounts.proceeds),
      money(amounts.basis, "Not provided"),
      money(amounts.marketDiscount),
      money(amounts.washSale),
      money(amounts.gain),
      sale.stockPlan ? "  Stock plan *" : "  Sale",
    ],
  };
}

function drawSales(flow: Flow, rows: SaleRow[]) {
  for (const box of ["partI.boxA", "partI.boxB", "partII.boxD", "partII.boxE"] as const) {
    const group = rowsOfBox(rows, box);
    if (group.length === 0) continue;
    const letter = boxLetter(box);
    const term = box.startsWith("partII.") ? "LONG-TERM" : "SHORT-TERM";
    const covered = isBasisReported(box);
    const totals = totalsOfRows(group, `box${letter}`);
    drawTable(
      flow,
      LOOK,
      {
        text: `${term} TRANSACTIONS FOR ${covered ? "COVERED" : "NONCOVERED"} TAX LOTS`,
        note: `Report on ${form8949Part(box)}, with box ${letter} checked. ${
          covered
            ? "Basis is reported to the IRS (box 12)."
            : "Basis is not reported to the IRS (box 5, noncovered security); a date acquired or a basis shown here is for your information."
        }`,
        over: "1a- Description of property / CUSIP / Symbol",
      },
      SALE_COLUMNS,
      [
        ...group.map(saleRow),
        { cells: [`Totals, box ${letter}`, "", "", ...amountCells(totals)], total: true },
      ],
    );
  }
}

const PLAN_COLUMNS: Column[] = [
  { head: "Plan", width: 38 },
  { head: "Date sold", width: 52 },
  { head: "Quantity", width: 62, right: true },
  { head: "Date\nacquired", width: 56, right: true },
  { head: "Proceeds", width: 70, right: true },
  { head: "Basis on\nForm 1099-B", width: 70, right: true },
  { head: "Ordinary\nincome", width: 68, right: true },
  { head: "Adjusted\ncost basis", width: 70, right: true },
  { head: "Adjusted gain\nor loss(-)", width: 70, right: true },
];

function drawPlan(flow: Flow, rows: SaleRow[]) {
  drawTable(
    flow,
    LOOK,
    {
      text: "SUPPLEMENTAL INFORMATION FOR STOCK PLAN LOTS",
      note: "This page is not reported to the IRS. The basis on Form 1099-B leaves out the income you were taxed on when the shares vested (RSU) or were bought at a discount and sold (ESPP); your employer reports that income on Form W-2. The adjusted cost basis includes it. Use the adjusted cost basis to figure your gain or loss on Form 8949.",
      over: "Description of property / CUSIP / Symbol",
    },
    PLAN_COLUMNS,
    rows.map((row) => {
      const { sale, index, amounts } = row;
      const plan = planAmounts(sale, index);
      return {
        over: propertyLine(row),
        cells: [
          { text: sale.stockPlan!, field: `sales.${index}.stockPlan` },
          tradeText(sale, index, "dateSold"),
          unitsCell(sale, index, 3),
          tradeText(sale, index, "dateAcquired"),
          money(amounts.proceeds),
          money(amounts.basis, "Not reported"),
          money(plan.income),
          money(plan.adjustedBasis),
          money(plan.gain),
        ],
      };
    }),
  );
}

export const consolidatedColumns: DrawLayout<ConsolidatedValue> = (
  ctx,
  value,
  parties,
  taxYear,
) => {
  let title = "";
  const flow: Flow = { ctx, y: 0, head: () => drawNextHead(ctx, value, taxYear, title) };
  const begin = (next: string) => {
    title = next;
    startPage(flow);
  };
  flow.y = drawFirstHead(ctx, value, parties, taxYear);
  drawTextCenter(ctx, "Summary Information", X_MID, flow.y, { size: 11, bold: true });
  const yForms = flow.y + 20;
  const yDividends = drawForm(
    ctx,
    X0,
    yForms,
    [`DIVIDENDS AND DISTRIBUTIONS   ${taxYear} 1099-DIV`, "1545-0110"],
    dividendLines(value),
  );
  drawForm(
    ctx,
    X1 - 266,
    yForms,
    [`INTEREST INCOME   ${taxYear} 1099-INT`, "1545-0112"],
    interestLines(value),
  );
  flow.y = yDividends + 14;
  const rows = saleRows(value.sales ?? []);
  drawSalesSummary(flow, rows);
  const wide = { x: X0, width: X1 - X0, size: 6.5 };
  paragraph(flow, FURNISHED, { ...wide, bold: true });
  flow.y += 3;
  paragraph(flow, NOT_FURNISHED, wide);

  const dividends = dividendPaymentRows(value);
  if (dividends.length > 0) {
    begin("Detail for Dividends and Distributions");
    drawPayments(flow, dividends, "dividendPayments");
  }
  const interest = interestPaymentRows(value);
  if (interest.length > 0) {
    begin("Detail for Interest Income");
    drawPayments(flow, interest, "interestPayments");
  }
  if (rows.length > 0) {
    begin("Proceeds from Broker and Barter Exchange Transactions");
    drawText(ctx, `Form 1099-B   ${taxYear}   OMB No. 1545-0715`, X0, flow.y, { size: 8 });
    flow.y += 16;
    drawSales(flow, rows);
  }
  const planRows = rows.filter((row) => row.sale.stockPlan !== undefined);
  if (planRows.length > 0) {
    paragraph(flow, "* The stock plan supplement shows the adjusted cost basis of this lot.", wide);
    begin("Stock Plan Supplement");
    drawPlan(flow, planRows);
  }
  makeRoom(flow, 20);
  drawTextCenter(ctx, "End of statement", X_MID, flow.y + 6, { size: 7.5 });
  numberPages(flow, (page, text) => drawTextRight(page, text, X1, 24, { size: 8 }));
};
