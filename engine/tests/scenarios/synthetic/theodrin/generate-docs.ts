/* Renders the Form 1099-S into docs/: npx tsx tests/scenarios/synthetic/theodrin/generate-docs.ts */

import { writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { form1099SPdf } from "../../documents/form1099S.js";
import { THEODRIN, THEODRIN_TAX_YEAR, form1099S } from "./facts.js";

const docsDir = join(dirname(fileURLToPath(import.meta.url)), "docs");

async function main() {
  const file = "01-1099-s-san-joaquin-escrow.pdf";
  const pdf = await form1099SPdf(
    form1099S,
    {
      filerStreet: "2350 Tulare Street, Suite 300",
      filerCityStateZip: "Fresno, CA 93721",
      transferorName: `${THEODRIN.firstName} ${THEODRIN.lastName}`,
      transferorTin: "***-**-6741",
      transferorStreet: THEODRIN.street,
      transferorCityStateZip: `${THEODRIN.city}, ${THEODRIN.state} ${THEODRIN.zip}`,
      fileNumber: "SJE-25-3361",
    },
    THEODRIN_TAX_YEAR,
  );
  await writeFile(join(docsDir, file), pdf);
  console.log(`✓ ${file} (${pdf.length} bytes)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
