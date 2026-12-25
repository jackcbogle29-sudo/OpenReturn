/*
 * Renders Leilwin's input documents into docs/ from the values facts.ts holds:
 * npx tsx tests/scenarios/synthetic/leilwin/generate-docs.ts
 */

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { form1099BSalesPdf } from "../../documents/form1099BSales.js";
import { form3922Pdf } from "../../documents/form3922.js";
import { formW2Pdf } from "../../documents/formW2.js";
import { SALE_BOXES } from "./decisions.js";
import { HOME, LEILWIN_TAX_YEAR, purchases, w2 } from "./facts.js";

const docsDir = join(dirname(fileURLToPath(import.meta.url)), "docs");

const fullName = `${HOME.firstName} ${HOME.lastName}`;
const cityStateZip = `${HOME.city}, ${HOME.state} ${HOME.zip}`;
const employer = w2.employerAddress!;

const form3922 = (purchase: keyof typeof purchases) =>
  form3922Pdf(purchases[purchase], {
    employerStreet: employer.line1,
    employerCityStateZip: `${employer.city}, ${employer.state} ${employer.zip}`,
    employeeName: fullName,
    employeeTin: HOME.ssn,
    employeeStreet: HOME.street,
    employeeCityStateZip: cityStateZip,
    accountNumber: "BWTR-ESPP-0139",
  });

const documents: Array<[string, Promise<Uint8Array>]> = [
  ["01-brightwater-w2.pdf", formW2Pdf(w2, { taxYear: LEILWIN_TAX_YEAR })],
  ["02-form-3922-june-2023.pdf", form3922("june2023")],
  ["03-form-3922-december-2024.pdf", form3922("december2024")],
  ["04-form-3922-june-2025.pdf", form3922("june2025")],
  [
    "05-harborline-1099-b.pdf",
    form1099BSalesPdf({
      taxYear: LEILWIN_TAX_YEAR,
      payer: {
        name: "Harborline Brokerage LLC",
        tin: "00-0000422",
        addressLines: ["500 Pier Street, Suite 900", "San Francisco, CA 94105"],
        phone: "415-555-0122",
      },
      recipient: { name: fullName, tin: HOME.ssn, addressLines: [HOME.street, cityStateZip] },
      accountNumber: "HL-3922-0139",
      sales: SALE_BOXES,
      notes: [
        "Shares from an employee stock purchase plan: the cost or other basis is the price you paid. It does not include income your employer reports, or that you must report, when you sell. You may need to adjust it on Form 8949.",
      ],
    }),
  ],
];

async function main() {
  await mkdir(docsDir, { recursive: true });
  for (const [name, pdf] of documents) {
    await writeFile(join(docsDir, name), await pdf);
    console.log(`✓ ${name}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
