/*
 * California Schedule K-1 (565, 568 and 100S), the owner's share of a
 * partnership's, an LLC's or an S corporation's income (2025). Item letters, line
 * numbers, labels and columns follow the FTB forms (ftb.ca.gov/forms/2025/
 * 2025-565-k-1.pdf, 2025-568-k-1.pdf and 2025-100s-k-1.pdf). Column (d) is
 * column (b) plus column (c). Column (e), California source amounts, stays
 * blank: the entity leaves it blank for a California resident
 * (ca-568-sched-k1-inst-2025::sec::schedule-k-1-568::b02).
 */

import type { PartnershipK1FactValue, SCorporationK1FactValue } from "../../../src/facts/index.js";
import { drawBox, drawText, drawTextRight, drawWrapped, type Ctx } from "./draw.js";
import {
  addPage,
  checkbox,
  k1Amount,
  newK1Doc,
  optionalPercent,
  partyLines,
  X0,
  X_END,
  type K1Owner,
  type K1Party,
} from "./scheduleK1Draw.js";

type FormId = "565" | "568" | "100S";

/* One printed line: the federal amount, column (b), and California's adjustment, column (c). */
export interface CaliforniaK1Row {
  line: string;
  federal: number;
  adjustment: number;
}

export interface CaliforniaK1 {
  form: FormId;
  /* The federal K-1 it goes with: the entity's name and EIN, the kind of owner, the percentages. */
  federal: PartnershipK1FactValue | SCorporationK1FactValue;
  entity: Omit<K1Party, "name">;
  /* The Secretary of State file number, or the California corporation number. */
  stateNumber: string;
  owner: K1Owner;
  investmentPartnership?: boolean;
  rows: CaliforniaK1Row[];
  /* The entity's supplemental statement: what a line's column (c) is made of. */
  statement?: string[];
}

type Line = [line: string, label: string];
interface LineGroup {
  heading: string;
  lines: Line[];
}

const AMT: Array<[string, string]> = [
  ["a", "Depreciation adjustment on property placed in service after 1986"],
  ["b", "Adjusted gain or loss"],
  ["c", "Depletion (other than oil & gas)"],
  ["d", "Gross income from oil, gas, and geothermal properties"],
  ["e", "Deductions allocable to oil, gas, and geothermal properties"],
  ["f", "Other alternative minimum tax items"],
];
const amtLines = (line: string): Line[] => AMT.map(([sub, label]) => [`${line}${sub}`, label]);

const PARTNERSHIP_INCOME: LineGroup[] = [
  {
    heading: "Income (Loss)",
    lines: [
      ["1", "Ordinary income (loss) from trade or business activities"],
      ["2", "Net income (loss) from rental real estate activities"],
      ["3", "Net income (loss) from other rental activities"],
      ["4a", "Guaranteed payments for services"],
      ["4b", "Guaranteed payments for capital"],
      ["4c", "Total guaranteed payments"],
      ["5", "Interest income"],
      ["6", "Dividends"],
      ["7", "Royalties"],
      ["8", "Net short-term capital gain (loss)"],
      ["9", "Net long-term capital gain (loss)"],
      ["10a", "Total gain under IRC Section 1231 (other than due to casualty or theft)"],
      ["10b", "Total loss under IRC Section 1231 (other than due to casualty or theft)"],
      ["11a", "Other portfolio income (loss). Attach schedule"],
      ["11b", "Total other income. Attach schedule"],
      ["11c", "Total other loss. Attach schedule"],
    ],
  },
];

const PARTNERSHIP_REST: LineGroup[] = [
  {
    heading: "Deductions",
    lines: [
      ["12", "Expense deduction for recovery property (IRC Section 179)"],
      ["13a", "Cash contributions"],
      ["13b", "Noncash contributions"],
      ["13c", "Investment interest expense"],
      ["13d", "Total expenditures to which an IRC Section 59(e) election may apply"],
      ["13e", "Deductions related to portfolio income"],
      ["13f", "Other deductions. Attach schedule"],
    ],
  },
  {
    heading: "Credits",
    lines: [
      ["15a", "Total withholding (equals amount on Form 592-B)"],
      ["15b", "Low-income housing credit"],
      ["15c", "Credits other than line 15b related to rental real estate activities"],
      ["15d", "Credits related to other rental activities"],
      ["15e", "Nonconsenting nonresident members’ tax"],
      ["15f", "Other credits. Attach required schedules or statements"],
    ],
  },
  { heading: "Alternative Minimum Tax (AMT) Items", lines: amtLines("17") },
  {
    heading: "Tax-exempt Income and Nondeductible Expenses",
    lines: [
      ["18a", "Tax-exempt interest income"],
      ["18b", "Other tax-exempt income"],
      ["18c", "Nondeductible expenses"],
    ],
  },
  {
    heading: "Distributions",
    lines: [
      ["19a", "Distributions of money (cash and marketable securities)"],
      ["19b", "Distributions of property other than money"],
    ],
  },
  {
    heading: "Other Information",
    lines: [
      ["20a", "Investment income"],
      ["20b", "Investment expenses"],
      ["20c", "Other information. See instructions"],
    ],
  },
];

const S_CORPORATION: LineGroup[] = [
  {
    heading: "Income (Loss)",
    lines: [
      ["1", "Ordinary business income (loss)"],
      ["2", "Net rental real estate income (loss)"],
      ["3", "Other net rental income (loss)"],
      ["4", "Interest income"],
      ["5", "Dividends"],
      ["6", "Royalties"],
      ["7", "Net short-term capital gain (loss)"],
      ["8", "Net long-term capital gain (loss)"],
      ["9", "Net IRC Section 1231 gain (loss)"],
      ["10a", "Other portfolio income (loss)"],
      ["10b", "Other income (loss)"],
    ],
  },
  {
    heading: "Deductions",
    lines: [
      ["11", "IRC Section 179 expense deduction"],
      ["12a", "Cash charitable contributions"],
      ["12b", "Noncash charitable contributions"],
      ["12c", "Investment interest expense"],
      ["12d", "IRC Section 59(e)(2) expenditures"],
      ["12e", "Deductions—portfolio"],
      ["12f", "Other deductions"],
    ],
  },
  {
    heading: "Credits",
    lines: [
      ["13a", "Low-income housing credit"],
      ["13b", "Credits related to rental real estate activities other than on line 13(a)"],
      ["13c", "Credits related to other rental activities"],
      ["13d", "Other credits"],
      ["14", "Total withholding (equals amount on Form 592-B)"],
    ],
  },
  { heading: "Alternative Minimum Tax (AMT) Items", lines: amtLines("15") },
  {
    heading: "Items Affecting Shareholder Basis",
    lines: [
      ["16a", "Tax-exempt interest income"],
      ["16b", "Other tax-exempt income"],
      ["16c", "Nondeductible expenses"],
      ["16d", "Total property distributions (including cash) other than dividends"],
      ["16e", "Repayment of loans from shareholders"],
    ],
  },
  {
    heading: "Other Information",
    lines: [
      ["17a", "Investment income"],
      ["17b", "Investment expenses"],
      ["17c", "Total taxable dividend distribution paid from accumulated earnings and profits"],
      ["17d", "Other information"],
    ],
  },
];

interface FormText {
  owner: string;
  entity: string;
  title: string;
  stateNumber: string;
  federalForm: string;
  /* The form's code, printed at the foot. */
  code: string;
  /* The lines of each side after Side 1. */
  sides: LineGroup[][];
}

const FORMS: Record<FormId, FormText> = {
  "565": {
    owner: "Partner",
    entity: "Partnership",
    title: "Partner’s Share of Income, Deductions, Credits, etc.",
    stateNumber: "California Secretary of State file number",
    federalForm: "1065",
    code: "7891253",
    sides: [PARTNERSHIP_INCOME, PARTNERSHIP_REST],
  },
  "568": {
    owner: "Member",
    entity: "LLC",
    title: "Member’s Share of Income, Deductions, Credits, etc.",
    stateNumber: "California Secretary of State file number",
    federalForm: "1065",
    code: "7901253",
    sides: [PARTNERSHIP_INCOME, PARTNERSHIP_REST],
  },
  "100S": {
    owner: "Shareholder",
    entity: "Corporation",
    title: "Shareholder’s Share of Income, Deductions, Credits, etc.",
    stateNumber: "California corporation number",
    federalForm: "1120-S",
    code: "7871253",
    sides: [S_CORPORATION],
  },
};

const LINE_W = 26;
const COLUMN_W = 74;
const LABEL_W = X_END - X0 - LINE_W - 4 * COLUMN_W;
const ROW_H = 14;

function drawHeading(ctx: Ctx, k1: CaliforniaK1, year: number, side: number) {
  const text = FORMS[k1.form];
  drawText(ctx, "TAXABLE YEAR", X0, 36, { size: 6.5, bold: true });
  drawText(ctx, String(year), X0, 44, { size: 18, bold: true });
  drawText(ctx, text.title, X0 + 90, 46, { size: 11, bold: true });
  drawTextRight(ctx, "CALIFORNIA SCHEDULE", X_END, 36, { size: 6.5, bold: true });
  drawTextRight(ctx, `K-1 (${k1.form})`, X_END, 45, { size: 14, bold: true });
  drawText(ctx, text.code, X0 + 230, 756, { size: 8 });
  drawTextRight(ctx, `Schedule K-1 (${k1.form}) ${year}  Side ${side}`, X_END, 756, {
    size: 8,
    bold: true,
  });
}

function party(ctx: Ctx, yPos: number, label: string, lines: string[], number: [string, string]) {
  const middle = X0 + 330;
  drawBox(ctx, X0, yPos, middle - X0, 52);
  drawText(ctx, `${label}’s name and address`, X0 + 4, yPos + 3, { size: 6.5 });
  lines.forEach((line, i) => drawText(ctx, line, X0 + 8, yPos + 14 + i * 12, { size: 9.5 }));
  drawBox(ctx, middle, yPos, X_END - middle, 52);
  drawText(ctx, number[0], middle + 4, yPos + 3, { size: 6.5 });
  drawText(ctx, number[1], middle + 8, yPos + 14, { size: 9.5 });
}

interface Item {
  label: string;
  /* A text answer, or check boxes. */
  value?: string;
  checks?: Array<[string, boolean | undefined]>;
}

const yesNo = (answer: boolean): Array<[string, boolean]> => [
  ["Yes", answer],
  ["No", !answer],
];
const percent = (value: number | undefined) => {
  const text = optionalPercent(value);
  return text ? `${text} %` : "";
};

/* Side 1's lettered items that the federal K-1 fact answers, in the form's order. */
function itemsOf({ form, federal, owner, investmentPartnership }: CaliforniaK1): Item[] {
  const finalOrAmended: Item = {
    label: "Check here if this is:",
    checks: [
      ["A final Schedule K-1", federal.finalK1],
      ["An amended Schedule K-1", federal.amendedK1],
    ],
  };
  const resident: Item = {
    label: `Is this ${FORMS[form].owner.toLowerCase()} a resident of California?`,
    checks: yesNo(true),
  };
  const entityType: Item = {
    label: `What type of entity is this ${FORMS[form].owner.toLowerCase()}?`,
    value: owner.entityType,
  };
  if (federal.form === "1120-S")
    return [
      {
        label: "Current year allocation percentage",
        value: percent(federal.allocationPercent),
      },
      finalOrAmended,
      entityType,
      resident,
    ];
  const kind: Item = {
    label: "Is this partner a:",
    checks: [
      ["General partner", federal.partnerType === "general"],
      ["Limited partner", federal.partnerType === "limited"],
    ],
  };
  return [
    ...(form === "565" ? [kind] : []),
    entityType,
    {
      label: `Is this ${FORMS[form].owner.toLowerCase()} a foreign ${FORMS[form].owner.toLowerCase()}?`,
      checks: yesNo(false),
    },
    {
      label: "Percentage at the end of the year: profit, loss, capital",
      value: [federal.profitPercent, federal.lossPercent, federal.capitalPercent]
        .map(percent)
        .join("     "),
    },
    {
      label: "Check here if this is:",
      checks: [
        ["A publicly traded partnership (IRC Section 469(k)(2))", federal.publiclyTraded],
        ["An investment partnership (R&TC Section 17955)", investmentPartnership === true],
      ],
    },
    finalOrAmended,
    resident,
  ];
}

function drawSideOne(ctx: Ctx, k1: CaliforniaK1, year: number) {
  const text = FORMS[k1.form];
  const { entityName, entityEin } = k1.federal;
  drawHeading(ctx, k1, year, 1);
  party(ctx, 74, text.owner, partyLines(k1.owner), ["SSN, ITIN, or FEIN", k1.owner.tin]);
  party(ctx, 126, text.entity, partyLines({ name: entityName, ...k1.entity }), [
    `${text.entity}’s FEIN`,
    entityEin,
  ]);
  drawText(ctx, text.stateNumber, X0 + 334, 154, { size: 6.5 });
  drawText(ctx, k1.stateNumber, X0 + 338, 164, { size: 9.5 });
  let yPos = 192;
  for (const { label, value, checks } of itemsOf(k1)) {
    drawText(ctx, label, X0 + 4, yPos, { size: 8 });
    if (value) drawTextRight(ctx, value, X_END - 6, yPos, { size: 9 });
    checks?.forEach(([name, checked], i) => {
      checkbox(ctx, X0 + 20 + i * 250, yPos + 14, checked);
      drawText(ctx, name, X0 + 32 + i * 250, yPos + 14, { size: 8 });
    });
    yPos += checks ? 32 : 20;
  }
  const caution = `Caution: Refer to the ${text.owner.toLowerCase()}’s instructions for Schedule K-1 (${k1.form}) before entering information from this schedule on your California tax return.`;
  yPos = drawWrapped(ctx, caution, X0 + 4, yPos + 6, X_END - X0 - 8, { size: 8, lineGap: 2 });
  if (!k1.statement) return;
  drawText(ctx, "Supplemental statement", X0 + 4, yPos + 20, { size: 9, bold: true });
  yPos += 36;
  for (const line of k1.statement)
    yPos = drawWrapped(ctx, line, X0 + 4, yPos, X_END - X0 - 8, { size: 9, lineGap: 3 }) + 4;
}

const columnX = (index: number) => X0 + LINE_W + LABEL_W + index * COLUMN_W;

function drawColumnHeadings(ctx: Ctx, k1: CaliforniaK1) {
  const { owner, federalForm } = FORMS[k1.form];
  const share = owner === "Shareholder" ? "Pro-rata share items" : "Distributive share items";
  const headings = [
    `(b) Amounts from federal Schedule K-1 (Form ${federalForm})`,
    "(c) California adjustments",
    "(d) Total amounts using California law. Combine (b) and (c)",
    "(e) California source amounts and credits",
  ];
  drawBox(ctx, X0, 74, LINE_W + LABEL_W, 36);
  drawText(ctx, `(a) ${share}`, X0 + 4, 88, { size: 7.5, bold: true });
  headings.forEach((heading, i) => {
    drawBox(ctx, columnX(i), 74, COLUMN_W, 36);
    drawWrapped(ctx, heading, columnX(i) + 3, 77, COLUMN_W - 6, {
      size: 6.3,
      bold: true,
      lineGap: 1,
    });
  });
}

function drawLineRow(
  ctx: Ctx,
  [line, label]: Line,
  row: CaliforniaK1Row | undefined,
  yPos: number,
) {
  drawBox(ctx, X0, yPos, LINE_W, ROW_H);
  drawText(ctx, line, X0 + 4, yPos + 3, { size: 7.5, bold: true });
  drawBox(ctx, X0 + LINE_W, yPos, LABEL_W, ROW_H);
  drawWrapped(ctx, label, X0 + LINE_W + 3, yPos + 4, LABEL_W - 6, { size: 6 });
  // A blank column (c) says that California's amount is the federal one.
  const amounts = row
    ? [
        k1Amount(row.federal),
        row.adjustment === 0 ? "" : k1Amount(row.adjustment),
        k1Amount(row.federal + row.adjustment),
      ]
    : [];
  [0, 1, 2, 3].forEach((i) => {
    drawBox(ctx, columnX(i), yPos, COLUMN_W, ROW_H);
    if (amounts[i])
      drawTextRight(ctx, amounts[i], columnX(i) + COLUMN_W - 4, yPos + 3, { size: 8.5 });
  });
}

function drawLines(ctx: Ctx, k1: CaliforniaK1, groups: LineGroup[]) {
  drawColumnHeadings(ctx, k1);
  let yPos = 110;
  for (const { heading, lines } of groups) {
    drawBox(ctx, X0, yPos, X_END - X0, 11);
    drawText(ctx, heading, X0 + 4, yPos + 2, { size: 7, bold: true });
    yPos += 11;
    for (const line of lines) {
      drawLineRow(
        ctx,
        line,
        k1.rows.find((row) => row.line === line[0]),
        yPos,
      );
      yPos += ROW_H;
    }
  }
}

export async function californiaScheduleK1Pdf(k1: CaliforniaK1, year: number): Promise<Uint8Array> {
  const { sides } = FORMS[k1.form];
  const known = new Set(sides.flat().flatMap(({ lines }) => lines.map(([line]) => line)));
  const unknown = k1.rows.find((row) => !known.has(row.line));
  if (unknown) throw new Error(`Line ${unknown.line} is not on Schedule K-1 (${k1.form}).`);
  const { doc, fonts } = await newK1Doc();
  drawSideOne(addPage(doc, fonts), k1, year);
  sides.forEach((groups, i) => {
    const ctx = addPage(doc, fonts);
    drawHeading(ctx, k1, year, i + 2);
    drawLines(ctx, k1, groups);
  });
  return await doc.save();
}
