/* Renders the W-2 and the 1099-OIDs into docs/: npx tsx tests/scenarios/synthetic/hopwil/generate-docs.ts */

import { writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { form1099OidPdf } from "../../documents/form1099Oid.js";
import { formW2Pdf } from "../../documents/formW2.js";
import { cobaltStrips, harborlineCd, HOPWIL, HOPWIL_TAX_YEAR, w2 } from "./facts.js";

const docsDir = join(dirname(fileURLToPath(import.meta.url)), "docs");

const recipient = {
  recipientName: `${HOPWIL.firstName} ${HOPWIL.lastName}`,
  recipientTin: "***-**-1286",
  recipientStreet: HOPWIL.street,
  recipientCityStateZip: `${HOPWIL.city}, ${HOPWIL.state} ${HOPWIL.zip}`,
};
const COBALT = {
  ...recipient,
  payerStreet: "300 Meridian Court",
  payerCityStateZip: "Omaha, NE 68102",
  accountNumber: "CB-1286-04",
};
const HARBORLINE = {
  ...recipient,
  payerStreet: "9 Embarcadero Row",
  payerCityStateZip: "Morro Bay, CA 93442",
  accountNumber: "CD-70544",
};

async function main() {
  const docs: Array<[string, Uint8Array]> = [
    ["01-w2-granite-bar.pdf", await formW2Pdf(w2)],
    [
      "02-1099-oid-cobalt-securities.pdf",
      await form1099OidPdf([cobaltStrips], COBALT, HOPWIL_TAX_YEAR),
    ],
    [
      "03-1099-oid-harborline-bank.pdf",
      await form1099OidPdf([harborlineCd], HARBORLINE, HOPWIL_TAX_YEAR),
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
