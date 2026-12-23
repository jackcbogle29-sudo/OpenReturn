/* Renders the two Forms 1099-S and the Form 1098 into docs/: npx tsx tests/scenarios/synthetic/alivia/generate-docs.ts */

import { writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { form1098Pdf } from "../../documents/form1098.js";
import { form1099SPdf } from "../../documents/form1099S.js";
import { ALIVIA_TAX_YEAR, HOME, SPOUSE, TAXPAYER, homeForm, lotForm } from "./facts.js";

const docsDir = join(dirname(fileURLToPath(import.meta.url)), "docs");

const NAME = `${TAXPAYER.firstName} ${TAXPAYER.lastName}`;
const BOTH = `${NAME} & ${SPOUSE.firstName} ${SPOUSE.lastName}`;
const TIN = "***-**-6731";
const cityStateZip = `${HOME.city}, ${HOME.state} ${HOME.zip}`;
const transferor = {
  transferorTin: TIN,
  transferorStreet: HOME.line1,
  transferorCityStateZip: cityStateZip,
};

const documents: Array<[string, () => Promise<Uint8Array>]> = [
  [
    "01-1099-s-sutter-pines-title.pdf",
    () =>
      form1099SPdf(
        homeForm,
        {
          ...transferor,
          filerStreet: "455 Concar Drive, Suite 110",
          filerCityStateZip: "San Mateo, CA 94402",
          transferorName: BOTH,
          fileNumber: "SPT-2025-04418",
        },
        ALIVIA_TAX_YEAR,
      ),
  ],
  [
    "02-1099-s-gold-country-escrow.pdf",
    () =>
      form1099SPdf(
        lotForm,
        {
          ...transferor,
          filerStreet: "210 Broad Street",
          filerCityStateZip: "Nevada City, CA 95959",
          transferorName: NAME,
          fileNumber: "GCE-25-0917",
        },
        ALIVIA_TAX_YEAR,
      ),
  ],
  [
    "03-1098-american-river-home-loans.pdf",
    () =>
      form1098Pdf({
        taxYear: ALIVIA_TAX_YEAR,
        lenderName: "American River Home Loans",
        lenderTin: "00-0006735",
        lenderStreet: "1600 Creekside Drive",
        lenderCityStateZip: "Folsom, CA 95630",
        borrowerName: BOTH,
        borrowerTin: TIN,
        borrowerStreet: HOME.line1,
        borrowerCityStateZip: cityStateZip,
        accountNumber: "ARHL-558102",
        box1: 21000,
        box2: 600000,
        box3: "06/20/2025",
        box7SameAddress: true,
      }),
  ],
];

async function main() {
  for (const [file, draw] of documents) {
    const pdf = await draw();
    await writeFile(join(docsDir, file), pdf);
    console.log(`✓ ${file} (${pdf.length} bytes)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
