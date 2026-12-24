/* Renders the couple's W-2s and Schedules K-1 (each partnership's with its Schedule K-3) into docs/: npx tsx tests/scenarios/synthetic/melindhra/generate-docs.ts */

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { formW2Pdf } from "../../documents/formW2.js";
import { scheduleK1Form1041Pdf } from "../../documents/scheduleK1Form1041.js";
import { scheduleK1Form1065Pdf } from "../../documents/scheduleK1Form1065.js";
import { withScheduleK3, type K3Row } from "../../documents/scheduleK3.js";
import {
  FUNDS,
  HOME,
  MELINDHRA,
  MELINDHRA_TAX_YEAR,
  melindhraW2,
  SPOUSE,
  spouseW2,
  trustK1,
} from "./facts.js";

const docsDir = join(dirname(fileURLToPath(import.meta.url)), "docs");

const owner = ({ firstName, lastName, ssn }: typeof MELINDHRA) => ({
  name: `${firstName} ${lastName}`,
  tin: `XXX-XX-${ssn.slice(-4)}`,
  street: HOME.line1,
  cityStateZip: `${HOME.city}, ${HOME.state} ${HOME.zip}`,
  entityType: "Individual",
  domestic: true,
});

/* What the facts do not hold: each fund's address, and the lines of its Schedule K-3 (all U.S. source but one). */
const row = (line: string, amount: number, country = "US"): K3Row => ({ line, country, amount });
const PAPER: Record<string, { street: string; cityStateZip: string; grossIncome: K3Row[] }> = {
  "san-marcos-credit-fund": {
    street: "118 Blanco Plaza, Suite 300",
    cityStateZip: "San Marcos, TX 78666",
    grossIncome: [row("6", 2000), row("6", 8000, "CA"), row("20", 30000)],
  },
  "blanco-river-property-fund": {
    street: "7 Cypress Mill Road",
    cityStateZip: "Wimberley, TX 78676",
    grossIncome: [row("3", 12000), row("7", 1000), row("8", 4000)],
  },
  "comal-growth-fund": {
    street: "450 Landa Tower",
    cityStateZip: "New Braunfels, TX 78130",
    grossIncome: [row("1", 9000), row("11", 3000)],
  },
  "llano-warehouse-fund": {
    street: "2 Granite Rail Spur",
    cityStateZip: "Llano, TX 78643",
    grossIncome: [row("3", 15000), row("12", 20000)],
  },
  "guadalupe-apartment-fund": {
    street: "3100 River Bend Circle",
    cityStateZip: "Seguin, TX 78155",
    grossIncome: [row("3", 25000)],
  },
  "permian-crest-midstream": {
    street: "One Permian Crest Tower",
    cityStateZip: "Midland, TX 79701",
    grossIncome: [row("1", 60000)],
  },
  "gulf-lantern-terminals": {
    street: "880 Ship Channel Boulevard",
    cityStateZip: "Pasadena, TX 77506",
    grossIncome: [row("1", 20000)],
  },
};

async function fundPackage({ id, k1, holding }: (typeof FUNDS)[number]): Promise<Uint8Array> {
  const { grossIncome, ...partnership } = PAPER[id];
  const partner = owner(holding.owner === "spouse" ? SPOUSE : MELINDHRA);
  const k1Pdf = await scheduleK1Form1065Pdf(
    k1,
    { partnership, irsCenter: "Ogden, UT", partner },
    MELINDHRA_TAX_YEAR,
  );
  const taxes = k1.boxes.find(({ box }) => box === "21")?.amount;
  const foreignTaxes = taxes === undefined ? undefined : [{ country: "CA", amount: taxes }];
  return withScheduleK3(
    k1Pdf,
    { k1, partnership, partner, grossIncome, foreignTaxes },
    MELINDHRA_TAX_YEAR,
  );
}

async function write(name: string, pdf: Uint8Array) {
  await writeFile(join(docsDir, name), pdf);
  console.log(`✓ ${name} (${pdf.length} bytes)`);
}

async function main() {
  await mkdir(docsDir, { recursive: true });
  const w2 = { taxYear: MELINDHRA_TAX_YEAR };
  await write("01-w2-barton-ridge-orthopedics.pdf", await formW2Pdf(melindhraW2, w2));
  await write("02-w2-shoal-creek-systems.pdf", await formW2Pdf(spouseW2, w2));
  for (const [index, fund] of FUNDS.entries()) {
    await write(`0${index + 3}-schedule-k1-${fund.id}.pdf`, await fundPackage(fund));
  }
  await write(
    "10-schedule-k1-aurelle-vasquelle-family-trust.pdf",
    await scheduleK1Form1041Pdf(
      trustK1,
      {
        fiduciary: {
          name: "Hill Country Trust Company, Trustee",
          street: "15 Courthouse Square",
          cityStateZip: "Fredericksburg, TX 78624",
        },
        beneficiary: owner(MELINDHRA),
        form1041TFiled: "02/20/2026",
      },
      MELINDHRA_TAX_YEAR,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
