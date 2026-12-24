/*
 * Schedule K-1 (Form 1065), Partner's Share of Income, Deductions, Credits,
 * etc. (2025). Part, item and box numbers, labels and layout follow the IRS
 * form (irs.gov/pub/irs-pdf/f1065sk1.pdf, created 2/26/25). It prints what the
 * fact holds, item J at the start of the year, and the statements on pages of
 * their own. scheduleK1Software.ts prints the same face as tax software does.
 */

import type {
  PartnerCapitalAccount,
  PartnerLiabilities,
  PartnershipK1FactValue,
} from "../../../src/facts/index.js";
import type { DocumentParties, DrawLayout } from "./layout.js";
import {
  ENTITY_FIELDS,
  OWNER_FIELDS,
  drawActivityChecks,
  drawK1Footer,
  drawK1Header,
  drawLeftStack,
  drawPartIIIGrid,
  k1Pdf,
  optionalAmount,
  optionalPercent,
  ownerOf,
  partyLines,
  type Ctx,
  type K1Grid,
  type K1LeftItem,
  type K1Owner,
  type K1Party,
  type PlacedK1Box,
} from "./scheduleK1Draw.js";
import { drawStatementPages, type PrintedK1 } from "./scheduleK1Statement.js";

type Percents = "profitPercent" | "lossPercent" | "capitalPercent";
/* With item J at the start of the year. */
export type PrintedPartnershipK1 = PrintedK1<PartnershipK1FactValue> & {
  percentsAtStart?: Pick<PartnershipK1FactValue, Percents>;
};

/* What the K-1 prints that the fact does not hold. */
export interface PartnershipK1Parties {
  /* The partnership's address (its name is the fact's). */
  partnership: Omit<K1Party, "name">;
  /* Item C. */
  irsCenter: string;
  partner: K1Owner;
  /* A fiscal-year partnership's tax year; the K-1 is then the form of the year it begins. */
  fiscalYear?: { beginning: string; ending: string };
}

const one = (box: string, label: string) => ({ box, label, rows: 1 });
const coded = (box: string, label: string, rows: number) => ({ box, label, rows, coded: true });

export const PARTNERSHIP_GRID: K1Grid = [
  [
    one("1", "Ordinary business income (loss)"),
    one("2", "Net rental real estate income (loss)"),
    one("3", "Other net rental income (loss)"),
    one("4a", "Guaranteed payments for services"),
    one("4b", "Guaranteed payments for capital"),
    one("4c", "Total guaranteed payments"),
    one("5", "Interest income"),
    one("6a", "Ordinary dividends"),
    one("6b", "Qualified dividends"),
    one("6c", "Dividend equivalents"),
    one("7", "Royalties"),
    one("8", "Net short-term capital gain (loss)"),
    one("9a", "Net long-term capital gain (loss)"),
    one("9b", "Collectibles (28%) gain (loss)"),
    one("9c", "Unrecaptured section 1250 gain"),
    one("10", "Net section 1231 gain (loss)"),
    coded("11", "Other income (loss)", 3),
    one("12", "Section 179 deduction"),
    coded("13", "Other deductions", 4),
  ],
  [
    coded("14", "Self-employment earnings (loss)", 2),
    coded("15", "Credits", 2),
    { box: "16", label: "Schedule K-3 is attached if checked", rows: 1, check: true },
    coded("17", "Alternative minimum tax (AMT) items", 3),
    coded("18", "Tax-exempt income and nondeductible expenses", 3),
    coded("19", "Distributions", 2),
    coded("20", "Other information", 6),
    coded("21", "Foreign taxes paid or accrued", 5),
  ],
];

const percent = (value: number | undefined): string => {
  const text = optionalPercent(value);
  return text ? `${text} %` : "";
};

const dollars = (amount: number | undefined): string =>
  amount === undefined ? "" : `$ ${optionalAmount(amount)}`;

const yesNo = (value: boolean | undefined, field: string) => [
  { label: "Yes", checked: value === true, field },
  { label: "No", checked: value === false, field },
];

function partI(value: PartnershipK1FactValue, parties: PartnershipK1Parties): K1LeftItem[] {
  return [
    { part: "Part I", title: "Information About the Partnership" },
    {
      letter: "A",
      label: "Partnership’s employer identification number",
      height: 24,
      lines: [value.entityEin],
      lineFields: ["issuer.tin"],
    },
    {
      letter: "B",
      label: "Partnership’s name, address, city, state, and ZIP code",
      height: 46,
      lines: partyLines({ name: value.entityName, ...parties.partnership }),
      lineFields: ENTITY_FIELDS,
    },
    {
      letter: "C",
      label: "IRS center where partnership filed return:",
      height: 14,
      inlineValue: parties.irsCenter,
    },
    {
      letter: "D",
      label: "Check if this is a publicly traded partnership (PTP)",
      height: 14,
      rightCheck: { checked: value.publiclyTraded, field: "publiclyTraded" },
    },
  ];
}

function partnerHeader(value: PartnershipK1FactValue, partner: K1Owner): K1LeftItem[] {
  return [
    { part: "Part II", title: "Information About the Partner" },
    {
      letter: "E",
      label: "Partner’s SSN or TIN (Do not use TIN of a disregarded entity. See instructions.)",
      height: 24,
      lines: [partner.tin],
      lineFields: ["recipient.tin"],
    },
    {
      letter: "F",
      label: "Name, address, city, state, and ZIP code for partner entered in E. See instructions.",
      height: 46,
      lines: partyLines(partner),
      lineFields: OWNER_FIELDS,
    },
    ...partnerKind(value, partner),
    {
      letter: "H2",
      label: "If the partner is a disregarded entity (DE), enter the partner’s:  TIN          Name",
      height: 14,
    },
    {
      letter: "I1",
      label: "What type of entity is this partner?",
      height: 14,
      inlineValue: partner.entityType ?? "",
    },
    {
      letter: "I2",
      label: "If this partner is a retirement plan (IRA/SEP/Keogh/etc.), check here",
      height: 14,
      rightCheck: {},
    },
  ];
}

/* Items G and H1: the kind of partner. */
function partnerKind(value: PartnershipK1FactValue, partner: K1Owner): K1LeftItem[] {
  return [
    {
      letter: "G",
      label: "",
      height: 22,
      checks: [
        {
          label: "General partner or LLC member-manager",
          checked: value.partnerType === "general",
          field: "partnerType",
        },
        {
          label: "Limited partner or other LLC member",
          checked: value.partnerType === "limited",
          field: "partnerType",
        },
      ],
    },
    {
      letter: "H1",
      label: "",
      height: 14,
      checks: [
        { label: "Domestic partner", checked: partner.domestic === true },
        { label: "Foreign partner", checked: partner.domestic === false },
      ],
    },
  ];
}

function shares(value: PrintedPartnershipK1): K1LeftItem[] {
  const share = (label: string, key: Percents) => ({
    label,
    values: [percent(value.percentsAtStart?.[key]), percent(value[key])],
    fields: [`percentsAtStart.${key}`, key],
  });
  const liability = (label: string, key: keyof PartnerLiabilities) => ({
    label,
    values: [dollars(value.liabilitiesAtStart?.[key]), dollars(value.liabilitiesAtEnd?.[key])],
    fields: [`liabilitiesAtStart.${key}`, `liabilitiesAtEnd.${key}`],
  });
  return [
    {
      letter: "J",
      label: "Partner’s share of profit, loss, and capital (see instructions):",
      height: 56,
      columns: ["Beginning", "Ending"],
      rows: [
        share("Profit", "profitPercent"),
        share("Loss", "lossPercent"),
        share("Capital", "capitalPercent"),
      ],
    },
    {
      letter: "",
      label: "Check if decrease is due to:",
      height: 24,
      checks: [
        { label: "Sale or", checked: value.decreasedBySale, field: "decreasedBySale" },
        {
          label: "Exchange of partnership interest",
          checked: value.decreasedByExchange,
          field: "decreasedByExchange",
        },
      ],
    },
    {
      letter: "K1",
      label: "Partner’s share of liabilities:",
      height: 56,
      columns: ["Beginning", "Ending"],
      rows: [
        liability("Nonrecourse", "nonrecourse"),
        liability("Qualified nonrecourse financing", "qualifiedNonrecourseFinancing"),
        liability("Recourse", "recourse"),
      ],
    },
    ...liabilityChecks(value),
  ];
}

/* Items K2 and K3. */
function liabilityChecks(value: PartnershipK1FactValue): K1LeftItem[] {
  return [
    {
      letter: "K2",
      label: "Check this box if item K1 includes liability amounts from lower-tier partnerships",
      height: 22,
      rightCheck: {},
    },
    {
      letter: "K3",
      label:
        "Check if any of the above liability is subject to guarantees or other payment obligations by the partner. See instructions",
      height: 22,
      rightCheck: { checked: value.liabilitiesGuaranteed, field: "liabilitiesGuaranteed" },
    },
  ];
}

/* Item L, one line for each amount, as the form names them. */
export function capitalRows(value: PartnershipK1FactValue) {
  const labels: Array<[keyof PartnerCapitalAccount, string]> = [
    ["beginning", "Beginning capital account"],
    ["contributed", "Capital contributed during the year"],
    ["currentYearNetIncome", "Current year net income (loss)"],
    ["otherIncreaseOrDecrease", "Other increase (decrease) (attach explanation)"],
    ["withdrawalsAndDistributions", "Withdrawals and distributions"],
    ["ending", "Ending capital account"],
  ];
  return labels.map(([key, label]) => {
    const amount = value.capitalAccount?.[key];
    const less = key === "withdrawalsAndDistributions" && amount !== undefined;
    const text = less ? `$ (${optionalAmount(amount)})` : dollars(amount);
    return { label, values: [text], fields: [`capitalAccount.${key}`] };
  });
}

function capital(value: PartnershipK1FactValue): K1LeftItem[] {
  return [
    {
      letter: "L",
      label: "Partner’s Capital Account Analysis",
      height: 80,
      rows: capitalRows(value),
    },
    {
      letter: "M",
      label:
        "Did the partner contribute property with a built-in gain (loss)? If “Yes,” attach statement.",
      height: 30,
      checks: yesNo(value.contributedBuiltInGainProperty, "contributedBuiltInGainProperty"),
    },
    {
      letter: "N",
      label: "Partner’s Share of Net Unrecognized Section 704(c) Gain or (Loss)",
      height: 36,
      rows: [
        {
          label: "Beginning",
          values: [dollars(value.section704cAtStart)],
          fields: ["section704cAtStart"],
        },
        {
          label: "Ending",
          values: [dollars(value.section704cAtEnd)],
          fields: ["section704cAtEnd"],
        },
      ],
    },
  ];
}

const STATEMENT = {
  heading: "Schedule K-1 (Form 1065), Box 20, Code Z",
  title: "Statement A—QBI Pass-Through Entity Reporting (section 199A information)",
};

/* The form's one page; returns where Part III ends. A software print passes its own rows of Part III. */
export function drawK1Form1065Face(
  ctx: Ctx,
  value: PrintedPartnershipK1,
  parties: PartnershipK1Parties,
  year: number,
  partIII: { grid: K1Grid; boxes: PlacedK1Box[] } = {
    grid: PARTNERSHIP_GRID,
    boxes: value.boxes,
  },
): number {
  drawK1Header(ctx, {
    form: "1065",
    year,
    omb: "1545-0123",
    title: ["Partner’s Share of Income, Deductions,", "Credits, etc."],
    partIIITitle: [
      "Partner’s Share of Current Year Income,",
      "Deductions, Credits, and Other Items",
    ],
    finalK1: value.finalK1,
    amendedK1: value.amendedK1,
    fiscalYear: parties.fiscalYear,
  });
  drawLeftStack(
    ctx,
    [
      ...partI(value, parties),
      ...partnerHeader(value, parties.partner),
      ...shares(value),
      ...capital(value),
    ],
    140,
  );
  const k3 = { checked: value.scheduleK3Attached, field: "scheduleK3Attached" };
  const gridBottom = drawPartIIIGrid(ctx, partIII.grid, partIII.boxes, { "16": k3 });
  const bottom = drawActivityChecks(ctx, gridBottom + 2, ["22", "23"], value);
  drawK1Footer(ctx, "1065", year, "11394R");
  return bottom;
}

export const partnershipParties = (parties: DocumentParties, irsCenter: string) => ({
  partnership: parties.issuer,
  irsCenter,
  partner: ownerOf(parties),
});

export const scheduleK1Form1065Layout: DrawLayout<PrintedPartnershipK1> = (
  ctx,
  value,
  parties,
  year,
) => {
  const printed = partnershipParties(parties, "Ogden, UT");
  drawK1Form1065Face(ctx, value, printed, year);
  drawStatementPages(ctx, value, printed.partner, year, STATEMENT);
};

export const scheduleK1Form1065Pdf = (
  value: PrintedPartnershipK1,
  parties: PartnershipK1Parties,
  year: number,
): Promise<Uint8Array> =>
  k1Pdf((ctx) => {
    drawK1Form1065Face(ctx, value, parties, year);
    drawStatementPages(ctx, value, parties.partner, year, STATEMENT);
  });
