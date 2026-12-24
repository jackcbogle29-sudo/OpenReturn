/*
 * Form 1099-DA, Digital Asset Proceeds From Broker Transactions, as a crypto
 * exchange sends it: a substitute statement that lists the sales, one row
 * each, by the box of Form 8949 that they go under. The box numbers are those
 * of the 2025 form: https://www.irs.gov/pub/irs-pdf/f1099da.pdf
 *
 * Boxes G, H, J and K are the sales on the form. Boxes I and L are sales that
 * the exchange did not report (small totals of a stablecoin, for example); it
 * lists them for the customer. A box that is the same for a whole section
 * (2, 3a, 6, 7, 9) prints once, over the section.
 */

import { rgb } from "@cantoo/pdf-lib";
import { isLongTermBox } from "../../../src/facts/index.js";
import {
  drawCell,
  drawTable,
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
  rowsOfBox,
  saleRows,
  totalsOfRows,
  tradeText,
  unitsCell,
  type BrokerSale,
  type Printed,
  type SaleRow,
} from "./brokerSales.js";
import { FURNISHED } from "./consolidated1099.js";
import { drawLine, drawText, drawTextRight, fmtMoney, type Ctx } from "./draw.js";
import type { DocumentParties, DrawLayout } from "./layout.js";

export type ExchangeBox =
  "partI.boxG" | "partI.boxH" | "partI.boxI" | "partII.boxJ" | "partII.boxK" | "partII.boxL";

/* The description is the asset's name (box 1b), the quantity its units (box 1c). */
export interface ExchangeSale extends Pick<BrokerSale<ExchangeBox>, "trade" | "box"> {
  /* Box 1a: the asset's nine-character code in the token registry. */
  code?: string;
}

export interface ExchangeValue {
  payerName: string;
  payerTin: string;
  accountNumber: string;
  corrected?: boolean;
  sales: ExchangeSale[];
}

const X0 = 32;
const X1 = 580;
const X_MID = 306;
const ACCENT = rgb(0.05, 0.32, 0.42);
const LOOK: Look = {
  x: X0,
  size: 6.8,
  lead: 10,
  titleSize: 9.5,
  headColor: ACCENT,
  rule: rgb(0.8, 0.85, 0.87),
};

const BOXES: ExchangeBox[] = [
  "partI.boxG",
  "partI.boxH",
  "partII.boxJ",
  "partII.boxK",
  "partI.boxI",
  "partII.boxL",
];
const isOnForm = (box: ExchangeBox) => !"IL".includes(boxLetter(box));
const termOf = (box: ExchangeBox) => (isLongTermBox(box) ? "Long-term" : "Short-term");

const money = (printed: Printed | undefined, blank = ""): Cell => {
  if (printed === undefined) return blank;
  const sign = printed.amount < 0 ? "-$" : "$";
  return { text: `${sign}${fmtMoney(Math.abs(printed.amount))}`, field: printed.field };
};

const dateMade = ({ corrected }: ExchangeValue, taxYear: number): Cell => [
  corrected ? "Corrected " : "Issued ",
  { text: `0${corrected ? 3 : 2}/12/${taxYear + 1}`, field: "printed.statementDate" },
];

function drawFirstHead(
  ctx: Ctx,
  value: ExchangeValue,
  { issuer, recipient }: DocumentParties,
  taxYear: number,
): number {
  const at = (cell: Cell, xPos: number, yPos: number, size = 8, bold = false) =>
    drawCell(ctx, cell, xPos, yPos, 262, { size, bold });
  drawText(ctx, `Form 1099-DA   ${taxYear}`, X0, 40, { size: 17, bold: true, color: ACCENT });
  at("Digital Asset Proceeds From Broker Transactions", X0, 62, 10);
  drawTextRight(ctx, "Copy B for recipient   OMB No. 1545-2330", X1, 64, { size: 7.5 });
  if (value.corrected) {
    drawTextRight(ctx, "CORRECTED", X1, 42, { size: 13, bold: true, field: "corrected" });
  }
  drawLine(ctx, X0, 78, X1, 78, { thickness: 1.2 });
  const label = (text: string, xPos: number, yPos: number) =>
    drawText(ctx, text, xPos, yPos, { size: 6.5, bold: true, color: ACCENT });
  label("FILER", X0, 86);
  at({ text: value.payerName, field: "issuer.name" }, X0, 96, 9.5, true);
  at({ text: issuer.street, field: "issuer.street" }, X0, 109);
  at({ text: issuer.cityStateZip, field: "issuer.cityStateZip" }, X0, 120);
  if (issuer.phone) at(["Tel. ", { text: issuer.phone, field: "issuer.phone" }], X0, 131);
  at(["Filer's TIN  ", { text: value.payerTin, field: "issuer.tin" }], X0, 146);
  label("RECIPIENT", X_MID + 6, 86);
  at({ text: recipient.name, field: "recipient.name" }, X_MID + 6, 96, 9.5, true);
  at({ text: recipient.street, field: "recipient.street" }, X_MID + 6, 109);
  at({ text: recipient.cityStateZip, field: "recipient.cityStateZip" }, X_MID + 6, 120);
  at(["Recipient's TIN  ", { text: recipient.tin, field: "recipient.tin" }], X_MID + 6, 135);
  at(["Account  ", { text: value.accountNumber, field: "accountNumber" }], X_MID + 6, 146);
  drawLine(ctx, X0, 162, X1, 162, { thickness: 0.5 });
  return 174;
}

function drawNextHead(ctx: Ctx, value: ExchangeValue, taxYear: number): number {
  const name: Cell = [
    { text: value.payerName, field: "issuer.name" },
    `   Form 1099-DA   ${taxYear}`,
  ];
  drawCell(ctx, name, X0, 40, 330, { size: 8, bold: true });
  const account: Cell = ["Account  ", { text: value.accountNumber, field: "accountNumber" }];
  drawCell(ctx, account, 370, 40, X1 - 370, { size: 8, right: true });
  drawLine(ctx, X0, 53, X1, 53, { thickness: 0.8 });
  return 64;
}

const SUMMARY_COLUMNS: Column[] = [
  { head: "Form 8949 box", width: 70 },
  { head: "Term", width: 70 },
  { head: "Cost basis", width: 122 },
  { head: "Proceeds", width: 96, right: true },
  { head: "Cost or other basis", width: 96, right: true },
  { head: "Net gain or loss", width: 98, right: true },
];

function basisStatus(box: ExchangeBox): string {
  if (!isOnForm(box)) return "Sale not reported to IRS";
  return isBasisReported(box) ? "Reported to IRS" : "Not reported to IRS";
}

function drawSummary(flow: Flow, rows: SaleRow[]) {
  const row = (cells: Cell[], of: SaleRow[], name: string, total = false): Row => {
    const { proceeds, basis, gain } = totalsOfRows(of, name);
    return { cells: [...cells, money(proceeds), money(basis), money(gain)], total };
  };
  const present = BOXES.filter((box) => rowsOfBox(rows, box).length > 0);
  drawTable(
    flow,
    { ...LOOK, size: 7.5, lead: 11.5 },
    { text: "Summary by Form 8949 box" },
    SUMMARY_COLUMNS,
    [
      ...present.map((box) =>
        row(
          [boxLetter(box), termOf(box), basisStatus(box)],
          rowsOfBox(rows, box),
          `box${boxLetter(box)}`,
        ),
      ),
      row(["Total", "", ""], rows, "all", true),
    ],
  );
}

const SALE_COLUMNS: Column[] = [
  { head: "1a\nCode", width: 54 },
  { head: "1b\nName of digital asset", width: 126 },
  { head: "1c\nNumber of units", width: 86, right: true },
  { head: "1d Date\nacquired", width: 50, right: true },
  { head: "1e Date sold\nor disposed", width: 52, right: true },
  { head: "1f\nProceeds", width: 60, right: true },
  { head: "1g Cost or\nother basis", width: 60, right: true },
  { head: "\nGain or loss", width: 64, right: true },
];

function sectionNote(box: ExchangeBox): string {
  const report = `Report on ${form8949Part(box)}, with box ${boxLetter(box)} checked.`;
  if (!isOnForm(box)) {
    return `These sales are not on your Form 1099-DA and were not reported to the IRS. You must still report them. ${report}`;
  }
  const covered = isBasisReported(box);
  return `${report} For each sale: basis is ${covered ? "" : "not "}reported to the IRS (box 2 ${covered ? "checked" : "not checked"}); ${covered ? "" : "noncovered security (box 9 checked); "}gross proceeds (box 3a); ${termOf(box).toLowerCase()} (box 6); proceeds only in cash (box 7 checked). All other boxes are blank.`;
}

function drawSales(flow: Flow, rows: SaleRow[], codes: Array<string | undefined>) {
  for (const box of BOXES) {
    const group = rowsOfBox(rows, box);
    if (group.length === 0) continue;
    const letter = boxLetter(box);
    const total = totalsOfRows(group, `box${letter}`);
    drawTable(
      flow,
      LOOK,
      {
        text: isOnForm(box)
          ? `${termOf(box)} sales, cost basis ${isBasisReported(box) ? "" : "not "}reported to the IRS`
          : `${termOf(box)} sales not reported on Form 1099-DA`,
        note: sectionNote(box),
      },
      SALE_COLUMNS,
      [
        ...group.map(({ sale, index, amounts }): Row => {
          const code = codes[index];
          const symbol = tradeText(sale, index, "symbol");
          return {
            cells: [
              code === undefined ? "" : { text: code, field: `sales.${index}.code` },
              [tradeText(sale, index, "description"), ...(symbol === "" ? [] : [" / ", symbol])],
              unitsCell(sale, index, 8),
              tradeText(sale, index, "dateAcquired"),
              tradeText(sale, index, "dateSold"),
              money(amounts.proceeds),
              money(amounts.basis, "Unknown"),
              money(amounts.gain),
            ],
          };
        }),
        {
          cells: [
            `Total, box ${letter}`,
            "",
            "",
            "",
            "",
            money(total.proceeds),
            money(total.basis),
            money(total.gain),
          ],
          total: true,
        },
      ],
    );
  }
}

export const form1099DaExchange: DrawLayout<ExchangeValue> = (ctx, value, parties, taxYear) => {
  const flow: Flow = { ctx, y: 0, head: () => drawNextHead(ctx, value, taxYear) };
  flow.y = drawFirstHead(ctx, value, parties, taxYear);
  const rows = saleRows(value.sales);
  drawSummary(flow, rows);
  drawSales(
    flow,
    rows,
    value.sales.map((sale) => sale.code),
  );
  const wide = { x: X0, width: X1 - X0, size: 7 };
  paragraph(flow, FURNISHED, { ...wide, bold: true });
  flow.y += 3;
  paragraph(
    flow,
    "Gains, losses, totals and any basis that is marked as not reported are for your information. VARIOUS: the units were acquired on more than one day. Unknown: the units came from another wallet or account, and you did not tell us what they cost.",
    wide,
  );
  numberPages(flow, (page, text) => {
    drawTextRight(page, text, X1, 764, { size: 7.5 });
    drawCell(page, dateMade(value, taxYear), X0, 764, 200, { size: 7.5 });
  });
};
