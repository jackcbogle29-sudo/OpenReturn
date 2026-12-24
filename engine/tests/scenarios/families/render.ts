/*
 * Draws the documents of the families. From engine/:
 *
 *   npx tsx tests/scenarios/families/render.ts [--out=<dir>] [<family> ...]
 *
 * Writes each family's docs/ (the 2025 documents) and README.md. The same recipe
 * gives the same bytes. With --out it also writes to <dir>/<family>/; give a
 * folder outside the repo:
 *
 *   2024/ and 2025/   that year's documents, and 2024/return-2024.pdf of a family with a packet
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { format } from "prettier";
import { drawDocument } from "../documents/layout.js";
import { familyScenarioNames, loadScenario } from "../index.js";
import type { FamilyScenario, Source } from "./family.js";
import { documentsOfBothYears, familyDocuments, type FamilyDocument } from "./familyDocuments.js";
import { return2024Input } from "./lastYearFacts.js";
import { return2024Pdf } from "./return2024.js";

export const drawFamilyDocument = ({ layout, value, parties, taxYear }: FamilyDocument) =>
  drawDocument(layout, value, parties, taxYear);

const cell = (text: string) => text.replace(/\|/g, "\\|");
const table = (head: string[], rows: string[][]): string[] =>
  [head, head.map(() => "---"), ...rows].map((row) => `| ${row.map(cell).join(" | ")} |`);

/** The family's README.md. */
export function readmeOf({ family, expected }: FamilyScenario): Promise<string> {
  const inHand = ({ options: { late, misread, unnoticed } }: Source): string => {
    if (late) return "after the first check";
    if (!misread) return "from the start";
    const boxes = Object.keys(misread).join(" and ");
    return `from the start, ${boxes} misread${unnoticed ? ` and not noticed: ${unnoticed}` : ""}`;
  };
  const documents = familyDocuments(family, "thisYear").map(({ title, file, source }) => [
    title,
    `[${file}](docs/${file})`,
    inHand(source),
  ]);
  const unusual = family.sources.flatMap(({ id, form, options }) =>
    options.unusual ? [`- ${id}-${form}: ${options.unusual}`] : [],
  );
  const inCode = (fieldIds: string[]) => fieldIds.map((fieldId) => `\`${fieldId}\``);
  const notConfirmed = inCode(expected.notConfirmed ?? []).map((line) => `- ${line}`);
  /* Each reason once, after all the lines it explains. */
  const errors = Object.entries(expected.engineErrors ?? {});
  const engineErrors = [...new Set(errors.map(([, reason]) => reason))].map((reason) => {
    const fieldIds = errors.filter((error) => error[1] === reason).map(([fieldId]) => fieldId);
    return `- ${inCode(fieldIds).join(", ")}: ${reason}`;
  });
  const listOf = (items: string[]) => (items.length > 0 ? items : ["None listed."]);
  const text = [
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
    ...(unusual.length > 0 ? ["## Unusual, and meant", "", ...unusual, ""] : []),
    "## Lines not confirmed outside the engine",
    "",
    ...listOf(notConfirmed),
    "",
    "## Lines the engine gets wrong",
    "",
    ...listOf(engineErrors),
    "",
  ].join("\n");
  return format(text, { parser: "markdown" });
}

function write(path: string, content: string | Uint8Array) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

async function renderFamily(name: string, out?: string) {
  const scenario = (await loadScenario(name)) as FamilyScenario;
  const folder = join(__dirname, name);
  write(join(folder, "README.md"), await readmeOf(scenario));
  for (const document of familyDocuments(scenario.family, "thisYear")) {
    write(join(folder, "docs", document.file), (await drawFamilyDocument(document)).pdf);
  }
  if (!out) return;
  for (const document of documentsOfBothYears(scenario.family)) {
    const path = join(out, name, String(document.taxYear), document.file);
    write(path, (await drawFamilyDocument(document)).pdf);
  }
  const packet = return2024Input(scenario.family);
  if (packet) {
    write(join(out, name, "2024", "return-2024.pdf"), (await return2024Pdf(packet)).pdf);
  }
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
