/* Renders Ryma's W-2 and Schedule K-1 (Form 1065) into docs/: npx tsx tests/scenarios/synthetic/ryma/generate-docs.ts */

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { formW2Pdf } from "../../documents/formW2.js";
import { scheduleK1Form1065Pdf } from "../../documents/scheduleK1Form1065.js";
import { fundK1, RYMA, RYMA_TAX_YEAR, rymaW2 } from "./facts.js";

const docsDir = join(dirname(fileURLToPath(import.meta.url)), "docs");

const partner = {
  name: `${RYMA.firstName} ${RYMA.lastName}`,
  tin: "XXX-XX-6781",
  street: RYMA.street,
  cityStateZip: `${RYMA.city}, ${RYMA.state} ${RYMA.zip}`,
  entityType: "Individual",
  domestic: true,
};

const partnership = { street: "600 Llano Estacado Plaza", cityStateZip: "Amarillo, TX 79101" };

async function write(name: string, pdf: Uint8Array) {
  await writeFile(join(docsDir, name), pdf);
  console.log(`✓ ${name} (${pdf.length} bytes)`);
}

async function main() {
  await mkdir(docsDir, { recursive: true });
  await write(
    "01-w2-yellow-house-surgical.pdf",
    await formW2Pdf(rymaW2, { taxYear: RYMA_TAX_YEAR }),
  );
  await write(
    "02-schedule-k1-tule-canyon-trend-fund.pdf",
    await scheduleK1Form1065Pdf(
      fundK1,
      { partnership, irsCenter: "Ogden, UT", partner },
      RYMA_TAX_YEAR,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
