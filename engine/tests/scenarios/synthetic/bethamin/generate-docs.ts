/* Renders the couple's W-2s and their federal and California Schedules K-1 into docs/: npx tsx tests/scenarios/synthetic/bethamin/generate-docs.ts */

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  californiaScheduleK1Pdf,
  type CaliforniaK1,
} from "../../documents/californiaScheduleK1.js";
import { formW2Pdf } from "../../documents/formW2.js";
import { scheduleK1Form1065Pdf } from "../../documents/scheduleK1Form1065.js";
import { scheduleK1Form1120SPdf } from "../../documents/scheduleK1Form1120S.js";
import {
  apartmentsHolding,
  apartmentsK1,
  BETHAMIN,
  BETHAMIN_TAX_YEAR,
  bethaminW2,
  bondFundHolding,
  bondFundK1,
  breweryHolding,
  breweryK1,
  HOME,
  pipelineHolding,
  pipelineK1,
  SPOUSE,
  spouseW2,
} from "./facts.js";

const docsDir = join(dirname(fileURLToPath(import.meta.url)), "docs");

const owner = ({ firstName, lastName, ssn }: typeof BETHAMIN) => ({
  name: `${firstName} ${lastName}`,
  tin: `XXX-XX-${ssn.slice(-4)}`,
  street: HOME.line1,
  cityStateZip: `${HOME.city}, ${HOME.state} ${HOME.zip}`,
  entityType: "Individual",
  domestic: true,
});

const APARTMENTS = { street: "3300 Kestrel Lane", cityStateZip: "Chula Vista, CA 91910" };
const BREWERY = { street: "88 Foundry Row", cityStateZip: "Escondido, CA 92025" };
const BOND_FUND = { street: "One Lindero Plaza, Suite 900", cityStateZip: "Wilmington, DE 19801" };
const PIPELINE = { street: "2700 Ridgeback Parkway", cityStateZip: "Tulsa, OK 74103" };

/* A California K-1's line: column (b) is the federal K-1's box, column (c) the adjustment. */
const line = (k1: CaliforniaK1["federal"], box: string, number: string, adjustment = 0) => ({
  line: number,
  federal: k1.boxes.find((entry) => entry.box === box)!.amount!,
  adjustment,
});

/* Column (c) of the fund's line 5 holds both of its interest differences, which its statement splits. */
const treasuryInterest = bondFundHolding.californiaInterestAdjustment!;
const otherStatesInterest = bondFundHolding.californiaTaxExemptInterestAdjustment!;

const CALIFORNIA: Array<[string, CaliforniaK1]> = [
  [
    "07-ca-schedule-k1-kestrel-lane-apartments.pdf",
    {
      form: "568",
      federal: apartmentsK1,
      entity: APARTMENTS,
      stateNumber: "000000006792",
      owner: owner(BETHAMIN),
      rows: [line(apartmentsK1, "2", "2", apartmentsHolding.californiaScheduleEAdjustment)],
      statement: [
        "Line 2, column (c): California does not allow the federal bonus depreciation of the building’s 2025 improvements.",
      ],
    },
  ],
  [
    "08-ca-schedule-k1-saltbush-brewing.pdf",
    {
      form: "100S",
      federal: breweryK1,
      entity: BREWERY,
      stateNumber: "0006793",
      owner: owner(SPOUSE),
      rows: [
        line(breweryK1, "1", "1", breweryHolding.californiaScheduleEAdjustment),
        line(breweryK1, "16", "16d"),
      ],
    },
  ],
  [
    "09-ca-schedule-k1-lindero-municipal-bond-fund.pdf",
    {
      form: "565",
      federal: bondFundK1,
      entity: BOND_FUND,
      stateNumber: "000000006794",
      owner: owner(BETHAMIN),
      investmentPartnership: true,
      rows: [
        line(bondFundK1, "5", "5", treasuryInterest + otherStatesInterest),
        line(bondFundK1, "18", "18a", -otherStatesInterest),
        line(bondFundK1, "19", "19a"),
      ],
      statement: [
        `Line 5, column (c): interest on U.S. Treasury bills, not taxed by California, (${-treasuryInterest}); interest on bonds of other states, taxed by California, ${otherStatesInterest.toLocaleString("en-US")}.`,
        "Line 18a, column (c): the interest on bonds of other states, moved to line 5.",
      ],
    },
  ],
  [
    "10-ca-schedule-k1-ridgeback-pipeline-partners.pdf",
    {
      form: "565",
      federal: pipelineK1,
      entity: PIPELINE,
      stateNumber: "000000006795",
      owner: owner(BETHAMIN),
      rows: [line(pipelineK1, "1", "1", pipelineHolding.californiaScheduleEAdjustment)],
    },
  ],
];

const partnershipK1 = (value: typeof apartmentsK1, partnership: typeof APARTMENTS) =>
  scheduleK1Form1065Pdf(
    value,
    { partnership, irsCenter: "Ogden, UT", partner: owner(BETHAMIN) },
    BETHAMIN_TAX_YEAR,
  );

async function write(name: string, pdf: Uint8Array) {
  await writeFile(join(docsDir, name), pdf);
  console.log(`✓ ${name} (${pdf.length} bytes)`);
}

async function main() {
  await mkdir(docsDir, { recursive: true });
  const w2 = { taxYear: BETHAMIN_TAX_YEAR };
  await write("01-w2-mission-estuary-biologics.pdf", await formW2Pdf(bethaminW2, w2));
  await write("02-w2-pacific-mesa-school.pdf", await formW2Pdf(spouseW2, w2));
  await write(
    "03-schedule-k1-kestrel-lane-apartments.pdf",
    await partnershipK1(apartmentsK1, APARTMENTS),
  );
  await write(
    "04-schedule-k1-saltbush-brewing.pdf",
    await scheduleK1Form1120SPdf(
      breweryK1,
      { corporation: BREWERY, irsCenter: "Ogden, UT", shareholder: owner(SPOUSE) },
      BETHAMIN_TAX_YEAR,
    ),
  );
  await write(
    "05-schedule-k1-lindero-municipal-bond-fund.pdf",
    await partnershipK1(bondFundK1, BOND_FUND),
  );
  await write(
    "06-schedule-k1-ridgeback-pipeline-partners.pdf",
    await partnershipK1(pipelineK1, PIPELINE),
  );
  for (const [name, k1] of CALIFORNIA) {
    await write(name, await californiaScheduleK1Pdf(k1, BETHAMIN_TAX_YEAR));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
