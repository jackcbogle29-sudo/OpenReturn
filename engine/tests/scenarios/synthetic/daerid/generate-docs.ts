/* Renders the Form 1099-S into docs/: npx tsx tests/scenarios/synthetic/daerid/generate-docs.ts */

import { writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { form1099SPdf } from "../../documents/form1099S.js";
import { DAERID_TAX_YEAR, HOME, SPOUSE, TAXPAYER, form1099S } from "./facts.js";

const docsDir = join(dirname(fileURLToPath(import.meta.url)), "docs");

async function main() {
  const file = "01-1099-s-lakeshore-escrow.pdf";
  const pdf = await form1099SPdf(
    form1099S,
    {
      filerStreet: "1420 Fifth Ave, Suite 2200",
      filerCityStateZip: "Seattle, WA 98101",
      transferorName: `${TAXPAYER.firstName} ${TAXPAYER.lastName} & ${SPOUSE.firstName} ${SPOUSE.lastName}`,
      transferorTin: "***-**-1121",
      transferorStreet: HOME.line1,
      transferorCityStateZip: `${HOME.city}, ${HOME.state} ${HOME.zip}`,
      fileNumber: "LES-2025-07181",
    },
    DAERID_TAX_YEAR,
  );
  await writeFile(join(docsDir, file), pdf);
  console.log(`✓ ${file} (${pdf.length} bytes)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
