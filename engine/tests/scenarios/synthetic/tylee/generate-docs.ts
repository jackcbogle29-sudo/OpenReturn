/* Renders the W-2, the 1099-INT and the 1099-OIDs into docs/: npx tsx tests/scenarios/synthetic/tylee/generate-docs.ts */

import { writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { form1099IntPdf } from "../../documents/form1099Int.js";
import { form1099OidPdf } from "../../documents/form1099Oid.js";
import { formW2Pdf } from "../../documents/formW2.js";
import { graniteBonds, graniteInterest, harborlineCd, TYLEE, TYLEE_TAX_YEAR, w2 } from "./facts.js";

const docsDir = join(dirname(fileURLToPath(import.meta.url)), "docs");

const recipient = {
  recipientName: `${TYLEE.firstName} ${TYLEE.lastName}`,
  recipientTin: "***-**-1212",
  recipientStreet: TYLEE.street,
  recipientCityStateZip: `${TYLEE.city}, ${TYLEE.state} ${TYLEE.zip}`,
};
const GRANITE = {
  ...recipient,
  payerStreet: "PO Box 1212",
  payerCityStateZip: "Denver, CO 80202",
  accountNumber: "GPB-448102",
};
const HARBORLINE = {
  ...recipient,
  payerStreet: "9 Embarcadero Row",
  payerCityStateZip: "Morro Bay, CA 93442",
  accountNumber: "CD-70031",
};

async function main() {
  const bonds = [graniteBonds.tips, graniteBonds.note, graniteBonds.municipal];
  const docs: Array<[string, Uint8Array]> = [
    ["01-w2-pelican-grade.pdf", await formW2Pdf(w2)],
    [
      "02-1099-int-granite-peak.pdf",
      await form1099IntPdf(graniteInterest, GRANITE, TYLEE_TAX_YEAR),
    ],
    ["03-1099-oid-granite-peak.pdf", await form1099OidPdf(bonds, GRANITE, TYLEE_TAX_YEAR)],
    [
      "04-1099-oid-harborline-bank.pdf",
      await form1099OidPdf([harborlineCd], HARBORLINE, TYLEE_TAX_YEAR),
    ],
  ];
  for (const [name, pdf] of docs) {
    await writeFile(join(docsDir, name), pdf);
    console.log(`✓ ${name} (${pdf.length} bytes)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
