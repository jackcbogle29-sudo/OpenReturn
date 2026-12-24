/*
 * Last year's return (tax year 2024) as a PDF: the official blanks, filled and
 * flat. It is a document a user uploads, not something the engine files. Its
 * lines are typed (return2024Lines.ts), and it carries no signature and no
 * word that it was filed.
 *
 * Every value names its place in the prior-year facts, less "prior_year_return.":
 * "form_1040.lines.line1z", "recurring_sources.interestPayers.0.amount". So what
 * Cade stores can be compared with what the page prints.
 */

import { bornBeforeJan2Of } from "../../../src/birthDate.js";
import { printsShareCount } from "../../../src/facts/index.js";
import { SSN, ssn, type FilingStatus } from "../../../src/values.js";
import type { DrawnValue } from "../documents/draw.js";
import { maskTin } from "../documents/printing.js";
import MAP from "./map2024.json" with { type: "json" };
import {
  groupSales,
  payers2024,
  readDocuments,
  sumOf,
  type DocumentFact,
  type Documents2024,
  type Payer2024,
  type Sale2024,
  type SaleBox,
  type Sales2024,
} from "./return2024Documents.js";
import {
  completeLines,
  type AllLines2024,
  type Form2024,
  type Lines2024,
} from "./return2024Lines.js";
import {
  drawCarryovers,
  drawCoverLetter,
  drawPayerStatement,
  drawSummary,
  type Preparer2024,
} from "./return2024Packet.js";
import {
  MARK,
  addForm,
  closeBook,
  openBook,
  type Book,
  type BoxOf,
  type Cell,
  type Sheet,
} from "./return2024Sheet.js";

export interface Person2024 {
  first: string;
  last: string;
  ssn: string;
  dob: string;
  occupation?: string;
  blind?: boolean;
}

/* Last year's lines as the prior-year facts hold them (the PriorYear* types, less returnYear). */
export interface LastYear2024 {
  form1040: Lines2024<"form1040">;
  schedule1?: Lines2024<"schedule1">;
  schedule2?: Lines2024<"schedule2">;
  schedule3?: Lines2024<"schedule3">;
  scheduleA?: Lines2024<"scheduleA"> & { electedGeneralSalesTax?: boolean };
  scheduleD?: Lines2024<"scheduleD"> & {
    printedCarryover?: { shortTerm?: number; longTerm?: number };
  };
  /* The other prior-year facts. Only a charitable carryover has a page; any other one throws. */
  other?: readonly DocumentFact[];
  /* There is no 2024 blank for California: throws. */
  form540?: object;
}

/* What the paper shows and the prior-year facts do not hold. */
export interface Print2024 {
  /* More lines: Schedule 8812, Forms 8959 and 8960, or a line such as Schedule D line 5. */
  lines?: AllLines2024;
  /* By trade id: a box of Form 8949, or Schedule D line 1a or 8a. */
  saleBoxes?: Partial<Record<string, SaleBox>>;
  digitalAssets?: boolean;
  /* The country of a foreign account: Schedule B line 7a is then Yes. */
  foreignAccount?: string;
  spouseItemizes?: boolean;
  /* A preparer's packet: a cover letter, a page of W-2s and 1099-Rs, and masked numbers. */
  preparer?: Preparer2024;
}

export interface Return2024 {
  filingStatus: FilingStatus;
  taxpayer: Person2024;
  spouse?: Person2024;
  /* Those claimed in 2024, four at most. */
  dependents?: ReadonlyArray<Person2024 & { relationship: string }>;
  address: { street: string; apt?: string; city: string; state: string; zip: string };
  lastYear: LastYear2024;
  /* The facts of the 2024 documents: W-2s, 1099s, sales, benefits. */
  documents: readonly DocumentFact[];
  print?: Print2024;
}

/* What each page needs: the input, read once. */
export interface Packet {
  input: Return2024;
  print: Print2024;
  documents: Documents2024;
  sales: Sales2024;
  lines: ReturnType<typeof completeLines>;
  payers: ReturnType<typeof payers2024>;
  /* An SSN or EIN as the packet prints it: a preparer's copy shows the last four digits. */
  number: (tin: string) => string;
  names: string;
}

const CHARITABLE = "prior_year_return.charitable_carryover";

function typedLines({ lastYear, print }: Return2024): AllLines2024 {
  const { other = [], form540, scheduleA, scheduleD, ...rest } = lastYear;
  if (form540 !== undefined) throw new Error("2024: no blank for the California return");
  const unprinted = other.find(([, key]) => key !== CHARITABLE);
  if (unprinted) throw new Error(`2024: ${unprinted[1]} is on no page of the packet`);
  const { electedGeneralSalesTax: _, ...linesA } = scheduleA ?? {};
  const { printedCarryover: __, ...linesD } = scheduleD ?? {};
  const facts: AllLines2024 = {
    ...rest,
    ...(scheduleA && { scheduleA: linesA }),
    ...(scheduleD && { scheduleD: linesD }),
  };
  const merged: Partial<Record<string, object>> = { ...facts };
  for (const [form, lines] of Object.entries(print?.lines ?? {})) {
    const twice = Object.keys(lines).find((line) => line in (merged[form] ?? {}));
    if (twice) throw new Error(`2024 ${form} ${twice} is typed twice`);
    merged[form] = { ...lines, ...merged[form] };
  }
  return merged as AllLines2024;
}

function readPacket(input: Return2024): Packet {
  const print = input.print ?? {};
  const documents = readDocuments(input.documents);
  const sales = groupSales(documents.trades, print.saleBoxes ?? {});
  const { taxpayer, spouse } = input;
  const masked = print.preparer !== undefined;
  const { foreignAccount } = print;
  const joint = input.filingStatus === "married_filing_jointly" ? spouse : undefined;
  return {
    input,
    print,
    documents,
    sales,
    lines: completeLines(typedLines(input), documents, sales, foreignAccount),
    payers: payers2024(documents, { foreignAccount, copies: masked ? "masked" : undefined }),
    number: (tin) => (masked ? maskTin(tin) : tin),
    names: [taxpayer, joint].flatMap((who) => (who ? `${who.first} ${who.last}` : [])).join(" & "),
  };
}

/* "form1040" → "form_1040", "scheduleD" → "schedule_d", as the prior-year fact keys. */
const pathOf = (form: Form2024): string => form.replace(/(\d+|[A-Z])$/, "_$1").toLowerCase();

const formatSsn = (raw: string): string => SSN.format(ssn(raw));

function writePerson(
  sheet: Sheet<"form1040">,
  packet: Packet,
  who: "taxpayer" | "spouse",
  person: Person2024,
): void {
  const path = `form_1040.${who}`;
  sheet.write(`${who}.firstName`, person.first, `${path}.firstName`);
  sheet.write(`${who}.lastName`, person.last, `${path}.lastName`);
  sheet.write(`${who}.ssn`, packet.number(ssn(person.ssn)), `${path}.ssn`);
  sheet.write(`${who}.occupation`, person.occupation, `${path}.occupation`);
  if (bornBeforeJan2Of(person.dob, 1960)) {
    sheet.check(`${who}.bornBeforeThreshold`, `${path}.bornBeforeThreshold`);
  }
  if (person.blind) sheet.check(`${who}.blind`, `${path}.blind`);
}

function writeDependents(sheet: Sheet<"form1040">, { input, number }: Packet): void {
  const rows = MAP.form1040.rows.dependents;
  const dependents = input.dependents ?? [];
  if (dependents.length > rows.length) throw new Error("2024: Form 1040 has four dependent rows");
  dependents.forEach((person, i) => {
    const path = `form_1040.dependents.${i}`;
    const child = Number(/\d{4}/.exec(person.dob)?.[0]) >= 2008; // under 17 at the end of 2024
    sheet.row(rows[i], [
      [`${person.first} ${person.last}`, `${path}.name`],
      [number(ssn(person.ssn)), `${path}.ssn`],
      [person.relationship, `${path}.relationship`],
      child ? [MARK, `${path}.childTaxCredit`] : undefined,
      child ? undefined : [MARK, `${path}.creditForOtherDependents`],
    ]);
  });
}

function writePreparer(sheet: Sheet<"form1040">, preparer: Preparer2024): void {
  sheet.write("preparerName", preparer.name, "form_1040.preparerName");
  sheet.write("preparer.firm", preparer.firm, "preparer.firm");
  const address = `${preparer.street}, ${preparer.cityStateZip}`;
  sheet.write("preparer.address", address, "preparer.address");
  sheet.write("preparer.phone", preparer.phone, "preparer.phone");
}

async function drawForm1040(book: Book, packet: Packet): Promise<void> {
  const { input, print, lines } = packet;
  const { address, filingStatus, spouse } = input;
  const sheet = await addForm(book, "form1040");
  writePerson(sheet, packet, "taxpayer", input.taxpayer);
  sheet.check(filingStatus, "form_1040.filingStatus");
  if (filingStatus === "married_filing_jointly" && spouse) {
    writePerson(sheet, packet, "spouse", spouse);
  } else if (filingStatus === "married_filing_separately" && spouse) {
    sheet.write("separateSpouseName", `${spouse.first} ${spouse.last}`, "form_1040.spouse.name");
  }
  for (const part of ["street", "apt", "city", "state", "zip"] as const) {
    sheet.write(`address.${part}`, address[part], `form_1040.address.${part}`);
  }
  sheet.check(`digitalAssets.${print.digitalAssets ? "yes" : "no"}`, "form_1040.digitalAssets");
  if (print.spouseItemizes) {
    sheet.check("spouseItemizesSeparate", "form_1040.spouseItemizesSeparate");
  }
  writeDependents(sheet, packet);
  if (lines.form1040?.line7 !== undefined && lines.scheduleD === undefined) {
    sheet.check("scheduleDNotRequired", "form_1040.scheduleDNotRequired");
  }
  sheet.amounts(lines.form1040 ?? {}, "form_1040.lines");
  sheet.check("designee.no", "form_1040.designee");
  if (print.preparer) writePreparer(sheet, print.preparer);
}

/* The forms with one name line. */
type Named = {
  [Form in Form2024]: "recipient.name" extends BoxOf<Form> ? Form : never;
}[Form2024];

/* The form's name line and amounts, when the packet has the form. `more` writes the rest. */
async function drawSchedule<Form extends Named>(
  book: Book,
  packet: Packet,
  form: Form,
  more?: (sheet: Sheet<Form>) => void,
): Promise<void> {
  const lines = packet.lines[form];
  if (lines === undefined) return;
  const sheet = await addForm(book, form);
  writeName(sheet, packet, "recipient.name", "recipient.tin");
  sheet.amounts(lines, pathOf(form));
  more?.(sheet);
}

function writeName<Form extends Form2024>(
  sheet: Sheet<Form>,
  packet: Packet,
  name: BoxOf<Form>,
  tin: BoxOf<Form>,
): void {
  sheet.write(name, packet.names, "recipient.name");
  sheet.write(tin, packet.number(formatSsn(packet.input.taxpayer.ssn)), "recipient.tin");
}

type PayerList = "interestPayers" | "dividendPayers";

/* The payers that fit in the rows. With more of them, the last row refers to a statement. */
const listed = (payers: Payer2024[], rows: number): Payer2024[] =>
  payers.length > rows ? payers.slice(0, rows - 1) : payers;

function writePayers(sheet: Sheet<"scheduleB">, payers: Payer2024[], list: PayerList): void {
  const rows = MAP.scheduleB.rows[list];
  const shown = listed(payers, rows.length);
  shown.forEach((payer, i) => {
    const path = `recurring_sources.${list}.${i}`;
    sheet.row(rows[i], [
      [payer.name, `${path}.name`],
      [payer.amount, `${path}.amount`],
    ]);
  });
  const rest = payers.slice(shown.length);
  if (rest.length === 0) return;
  sheet.row(rows[shown.length], [
    ["See attached statement", `schedule_b.${list}.statement`],
    [sumOf(rest), `schedule_b.${list}.statementAmount`],
  ]);
}

function writeScheduleB(sheet: Sheet<"scheduleB">, { payers, print }: Packet): void {
  writePayers(sheet, payers.interestPayers, "interestPayers");
  writePayers(sheet, payers.dividendPayers, "dividendPayers");
  const country = print.foreignAccount;
  const answer = country === undefined ? "no" : "yes";
  sheet.check(`line7a.${answer}`, "recurring_sources.hasForeignAccounts");
  if (country !== undefined) {
    sheet.check("fbar.yes", "schedule_b.fbar");
    sheet.write("line7b", country, "schedule_b.line7b");
  }
  sheet.check("line8.no", "schedule_b.line8");
}

/* The questions of Schedule D Part III, answered from the lines. */
function writeScheduleD(sheet: Sheet<"scheduleD">, { lines }: Packet): void {
  const { line15 = 0, line16 = 0, line18, line19 }: Lines2024<"scheduleD"> = lines.scheduleD ?? {};
  const { line3a }: Lines2024<"form1040"> = lines.form1040 ?? {};
  const answer = (line: "opportunityFund" | "line17" | "line20" | "line22", yes: boolean) => {
    sheet.check(`${line}.${yes ? "yes" : "no"}`, `schedule_d.${line}`);
    return yes;
  };
  answer("opportunityFund", false);
  if (line16 > 0 && answer("line17", line15 > 0)) answer("line20", !line18 && !line19);
  else answer("line22", (line3a ?? 0) > 0);
}

function saleRow({ trade, proceeds, cost, adjustment, gain }: Sale2024): Cell[] {
  const path = `form_8949.${trade.tradeId}`;
  const { quantity, description } = trade;
  const isCounted = quantity === undefined || printsShareCount(description);
  return [
    [isCounted ? description : `${quantity} sh ${description}`, `${path}.description`],
    [trade.dateAcquired, `${path}.dateAcquired`],
    [trade.dateSold, `${path}.dateSold`],
    [proceeds, `${path}.proceeds`],
    [cost, `${path}.costBasis`],
    [trade.adjustmentCode, `${path}.adjustmentCode`],
    [adjustment === 0 ? undefined : adjustment, `${path}.adjustmentAmount`],
    [gain, `${path}.gain`],
  ];
}

const FORM_8949_BOXES = ["A", "B", "C", "D", "E", "F"] as const;

/* A page for each box, and one more for each 14 sales. Part I or II only, as the box is. */
async function drawForm8949(book: Book, packet: Packet): Promise<void> {
  for (const box of FORM_8949_BOXES) {
    const sales = packet.sales.get(box) ?? [];
    const part = box < "D" ? "partI" : "partII";
    const { [part]: rows, [`${part}Total` as const]: totals } = MAP.form8949.rows;
    for (let first = 0; first < sales.length; first += rows.length) {
      const shown = sales.slice(first, first + rows.length);
      const sheet = await addForm(book, "form8949", [part === "partI" ? 1 : 2]);
      writeName(sheet, packet, `${part}.recipient.name`, `${part}.recipient.tin`);
      sheet.check(box, "form_8949.box");
      shown.forEach((sale, i) => sheet.row(rows[i], saleRow(sale)));
      const total = (column: "proceeds" | "cost" | "adjustment" | "gain") =>
        shown.reduce((sum, sale) => sum + sale[column], 0);
      const path = `form_8949.${box}.${first / rows.length + 1}`;
      sheet.row(totals[0], [
        [total("proceeds"), `${path}.proceeds`],
        [total("cost"), `${path}.costBasis`],
        undefined,
        [total("adjustment") || undefined, `${path}.adjustmentAmount`],
        [total("gain"), `${path}.gain`],
      ]);
    }
  }
}

function drawAttachments(book: Book, packet: Packet): void {
  const { input, payers, print } = packet;
  for (const list of ["interestPayers", "dividendPayers"] as const) {
    const shown = listed(payers[list], MAP.scheduleB.rows[list].length).length;
    if (shown < payers[list].length) drawPayerStatement(book, packet, list, shown);
  }
  if (print.preparer) drawSummary(book, packet);
  const charitable = input.lastYear.other?.find(([, key]) => key === CHARITABLE)?.[2];
  drawCarryovers(book, packet, {
    ...input.lastYear.scheduleD?.printedCarryover,
    charitable: (charitable as { totalCarryover: number } | undefined)?.totalCarryover,
  });
}

/* The forms stand in the order of their attachment sequence numbers. */
export async function return2024Pdf(
  input: Return2024,
): Promise<{ pdf: Uint8Array; drawn: DrawnValue[] }> {
  const packet = readPacket(input);
  const book = await openBook(input.print?.preparer !== undefined);
  if (input.print?.preparer) drawCoverLetter(book, packet, input.print.preparer);
  await drawForm1040(book, packet);
  await drawSchedule(book, packet, "schedule1");
  await drawSchedule(book, packet, "schedule2");
  await drawSchedule(book, packet, "schedule3");
  await drawSchedule(book, packet, "scheduleA", (sheet) => {
    if (input.lastYear.scheduleA?.electedGeneralSalesTax) {
      sheet.check("electedGeneralSalesTax", "schedule_a.electedGeneralSalesTax");
    }
  });
  await drawSchedule(book, packet, "scheduleB", (sheet) => writeScheduleB(sheet, packet));
  await drawSchedule(book, packet, "scheduleD", (sheet) => writeScheduleD(sheet, packet));
  await drawForm8949(book, packet);
  await drawSchedule(book, packet, "schedule8812", (sheet) => {
    const { line8 = 0, line11 = 0 }: Lines2024<"schedule8812"> = packet.lines.schedule8812 ?? {};
    sheet.check(line8 > line11 ? "line12.yes" : "line12.no", "schedule_8812.line12");
  });
  await drawSchedule(book, packet, "form8959");
  await drawSchedule(book, packet, "form8960");
  drawAttachments(book, packet);
  return closeBook(book);
}
