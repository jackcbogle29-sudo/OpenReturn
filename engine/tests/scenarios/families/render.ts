/*
 * Draws the documents of the families. From engine/:
 *
 *   npx tsx tests/scenarios/families/render.ts [--out=<dir>] [<family> ...]
 *
 * Writes each family's docs/ (the 2025 documents) and README.md. The same recipe
 * gives the same bytes. With --out it also writes to <dir>/<family>/, which is
 * outside the repo: the documents of both years, each with a .drawn.json (where
 * every value stands, for the photo tool), last year's return as a PDF when the
 * recipe asks for one, and export.json (both years' facts, for the tax check).
 */

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import type { DrawnValue } from "../documents/draw.js";
import { drawDocument } from "../documents/layout.js";
import { familyScenarioNames, loadScenario } from "../index.js";
import type { FamilyScenario } from "./family.js";
import {
  familyDocuments,
  inYear,
  ssnOf,
  TAX_YEARS,
  type FamilyDocument,
  type Year,
} from "./familyDocuments.js";
import { claimedIn, return2024Input } from "./lastYearFacts.js";

type Drawn = { pdf: Uint8Array; drawn: DrawnValue[] };

export const drawFamilyDocument = ({ layout, value, parties, taxYear }: FamilyDocument) =>
  drawDocument(layout, value, parties, taxYear);

const cell = (text: string) => text.replace(/\|/g, "\\|");
const table = (head: string[], rows: string[][]): string[] =>
  [head, head.map(() => "---"), ...rows].map((row) => `| ${row.map(cell).join(" | ")} |`);

/** The family's README.md. */
export function readmeOf({ family, expected }: FamilyScenario): string {
  const documents = familyDocuments(family, "thisYear").map(({ title, file, source }) => [
    title,
    `[${file}](docs/${file})`,
    source.options.late ? "after the first check" : "from the start",
  ]);
  const notConfirmed = (expected.notConfirmed ?? []).map((fieldId) => `- \`${fieldId}\``);
  return [
    `# ${family.name}`,
    "",
    "Written by `families/render.ts` from the recipe. Change the recipe, not this file.",
    "",
    family.story,
    "",
    "## 2025 documents",
    "",
    ...table(["Document", "File", "In hand"], documents),
    "",
    "## Lines not confirmed outside the engine",
    "",
    ...(notConfirmed.length > 0 ? notConfirmed : ["None listed."]),
    "",
  ].join("\n");
}

/* Both years as facts, with nothing the engine worked out. The tax check (taxcheck) reads it. */
function exportOf({ family, decisions }: FamilyScenario): object {
  const { name, taxpayer, spouse, dependents = [], answers, lastYear } = family;
  const byYear = <Item>(read: (year: Year) => Item) => ({
    lastYear: read("lastYear"),
    thisYear: read("thisYear"),
  });
  const both = byYear((year) => familyDocuments(family, year));
  return {
    format: "openreturn-family-export/1",
    family: name,
    taxpayer,
    spouse,
    dependents: dependents.map((person) => ({
      id: person.first,
      ...person,
      ...person.answers,
      onReturn: byYear((year) => claimedIn(year, person)),
      ssn: ssnOf(family, person.first),
    })),
    filingStatus: byYear((year) => inYear(family.filingStatus, year)),
    address: byYear((year) => inYear(family.address, year)),
    sources: family.sources.map((source) => {
      const { id, form, options } = source;
      const of = <Item>(read: (document: FamilyDocument) => Item) =>
        byYear((year) => {
          const document = both[year].find((each) => each.source === source);
          return document && read(document);
        });
      return {
        ...{ id, form, options },
        file: of((document) => `${document.taxYear}/${document.file}`),
        layout: of((document) => document.layoutName).thisYear ?? options.layout,
        facts: of((document) => document.facts),
      };
    }),
    answers: { lastYear: [], thisYear: answers },
    decisions: {
      thisYear: Object.fromEntries(
        decisions.map(({ decisionKey, decision }) => [decisionKey, decision]),
      ),
    },
    lastYearTyped: lastYear,
  };
}

/* TEMPORARY: return2024.ts is on another branch. Once it is merged, import return2024Pdf above. */
async function draw2024Return(scenario: FamilyScenario): Promise<Drawn | undefined> {
  const module = join(__dirname, "return2024.ts");
  if (!scenario.family.lastYear.packet || !existsSync(module)) return undefined;
  const { return2024Pdf } = (await import(module)) as {
    return2024Pdf: (input: object) => Promise<Drawn>;
  };
  return return2024Pdf(return2024Input(scenario.family));
}

function write(path: string, content: string | Uint8Array) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

function writeDrawn(path: string, { pdf, drawn }: Drawn) {
  write(path, pdf);
  write(path.replace(/\.pdf$/, ".drawn.json"), `${JSON.stringify(drawn, null, 1)}\n`);
}

async function renderFamily(name: string, out?: string) {
  const scenario = (await loadScenario(name)) as FamilyScenario;
  const folder = join(__dirname, name);
  write(join(folder, "README.md"), readmeOf(scenario));
  for (const document of familyDocuments(scenario.family, "thisYear")) {
    write(join(folder, "docs", document.file), (await drawFamilyDocument(document)).pdf);
  }
  if (!out) return;
  for (const year of ["lastYear", "thisYear"] as const) {
    for (const document of familyDocuments(scenario.family, year)) {
      const path = join(out, name, String(TAX_YEARS[year]), document.file);
      writeDrawn(path, await drawFamilyDocument(document));
    }
  }
  const packet = await draw2024Return(scenario);
  if (packet) writeDrawn(join(out, name, "2024", "return-2024.pdf"), packet);
  write(join(out, name, "export.json"), `${JSON.stringify(exportOf(scenario), null, 1)}\n`);
}

async function main() {
  const { values, positionals } = parseArgs({
    options: { out: { type: "string" } },
    allowPositionals: true,
  });
  const names = positionals.length > 0 ? positionals : familyScenarioNames();
  for (const name of names) {
    await renderFamily(name, values.out && resolve(values.out));
    console.log(`${name}: drawn`);
  }
}

/* The unit test imports the drawing without running it. */
if (process.argv[1] === __filename) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
