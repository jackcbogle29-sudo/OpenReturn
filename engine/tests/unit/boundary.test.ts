/*
 * The engine is a pure library. src/ may import only src/, node builtins, and
 * pure libraries (zod, pdf-lib): no agent, db, AI, or network clients.
 *
 * Check state dependencies through imports, including types. This cannot see
 * state answers on FilingInfo, saved keys, or field IDs in strings.
 */

import { readdirSync, readFileSync } from "node:fs";
import { join, posix, relative, resolve, sep } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const ENGINE_ROOT = resolve(__dirname, "../../src");
const ALLOWED_PACKAGES = new Set(["zod", "@cantoo/pdf-lib"]);

/*
 * Exact pairs. FilingInfo can import only types here. Drop the last two
 * when the deductions comparison moves to each state.
 */
const EXCEPTIONS = [
  ["registry.ts", "state/index.ts"],
  ["filingInfo.ts", "state/index.ts"],
  ["deductions/evaluate.ts", "state/ca/schedule-ca/standardDeduction.ts"],
  ["deductions/evaluate.ts", "state/ca/schedule-ca-540nr/fromScheduleCa.ts"],
] as const;

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return entry.name.endsWith(".ts") ? [full] : [];
  });
}

/* Visit nested import() calls and type queries too. preProcessFile misses export * as. */
function importsOf(file: string, text: string) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest);
  const imports: { spec: string; line: number; typeOnly: boolean }[] = [];
  function visit(node: ts.Node): void {
    let literal: ts.Node | undefined;
    let typeOnly = false;
    if (ts.isImportDeclaration(node)) {
      literal = node.moduleSpecifier;
      const clause = node.importClause;
      const names = clause?.namedBindings;
      typeOnly =
        !!clause?.isTypeOnly ||
        !!(
          !clause?.name &&
          names &&
          ts.isNamedImports(names) &&
          names.elements.length &&
          names.elements.every((element) => element.isTypeOnly)
        );
    } else if (ts.isExportDeclaration(node)) {
      literal = node.moduleSpecifier;
      typeOnly = node.isTypeOnly;
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      literal = node.arguments[0];
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      literal = node.argument.literal;
      typeOnly = true;
    }
    if (literal && ts.isStringLiteralLike(literal)) {
      const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
      imports.push({ spec: literal.text, line, typeOnly });
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return imports;
}

function targetOf(file: string, spec: string, sources: Map<string, string>): string {
  const path = posix.join(posix.dirname(file), spec);
  if (path.endsWith(".js")) return path.slice(0, -3) + ".ts";
  if (posix.extname(path)) return path;
  return sources.has(path + ".ts") ? path + ".ts" : posix.join(path, "index.ts");
}

function stateOf(path: string): string | undefined {
  return /^state\/([^/]+)\//.exec(path)?.[1];
}

type Importer = { file: string; line: number };
type Route = { chain: string[]; origin?: string };

/*
 * Walk backwards from the exceptions, breadth first. The first path to each
 * importer is shortest, even when type imports form cycles. Stop at FilingInfo:
 * its job is to join every form's answers.
 */
function indirectViolation(
  importers: Map<string, Importer[]>,
  routes: Map<string, Route>,
): string | undefined {
  let shortest: Route | undefined;
  let count = 0;
  for (const [target, route] of routes) {
    for (const { file, line } of importers.get(target) ?? []) {
      if (file === "filingInfo.ts" || routes.has(file)) continue;
      const next = { chain: [file, ...route.chain], origin: route.origin ?? `${file}:${line}` };
      routes.set(file, next);
      if (file.startsWith("federal/") || stateOf(file)) {
        count++;
        shortest ??= next;
      }
    }
  }
  if (!shortest) return;
  return `${shortest.origin} connects ${count} ${count === 1 ? "file" : "files"} to state code: ${shortest.chain.join(" → ")}. Import a shared helper directly instead.`;
}

function checkImports(sources: Map<string, string>) {
  const outside = new Map<string, string[]>();
  const state: string[] = [];
  const unused = new Set(EXCEPTIONS);
  const importers = new Map<string, Importer[]>();
  for (const [file, text] of sources) {
    const violations: string[] = [];
    outside.set(file, violations);
    for (const { spec, line, typeOnly } of importsOf(file, text)) {
      if (spec.startsWith("node:")) continue;
      if (!spec.startsWith(".")) {
        const pkg = spec.startsWith("@")
          ? spec.split("/").slice(0, 2).join("/")
          : spec.split("/")[0];
        if (!ALLOWED_PACKAGES.has(pkg)) violations.push(spec);
        continue;
      }
      const target = targetOf(file, spec, sources);
      if (target.startsWith("../")) violations.push(spec);
      const owner = stateOf(target);
      if (target === "state/index.ts" || owner) {
        const exception = EXCEPTIONS.find(([from, to]) => from === file && to === target);
        if (exception) {
          unused.delete(exception);
          if (file === "filingInfo.ts" && !typeOnly) {
            state.push(`${file}:${line} → ${target}. Use import type for the joined form answers.`);
          }
          continue;
        }
        const local = owner && owner === stateOf(file);
        const registration = file === "state/index.ts" && target === `state/${owner}/index.ts`;
        if (!local && !registration) {
          state.push(
            `${file}:${line} → ${target}. Keep state rules local and pass data through shared types.`,
          );
          continue;
        }
      }
      if (!importers.has(target)) importers.set(target, []);
      importers.get(target)!.push({ file, line });
    }
  }
  const routes = new Map<string, Route>();
  for (const pair of EXCEPTIONS) {
    const [file, target] = pair;
    if (unused.has(pair)) {
      state.push(`Remove the unused exception ${file} → ${target}.`);
    } else if (file !== "filingInfo.ts") {
      routes.set(file, { chain: [file, target] });
    }
  }
  const indirect = indirectViolation(importers, routes);
  if (indirect) state.push(indirect);
  return { outside, state };
}

describe("engine boundary", () => {
  const files = walk(ENGINE_ROOT);
  const sources = new Map(
    files.map((file) => [
      relative(ENGINE_ROOT, file).split(sep).join("/"),
      readFileSync(file, "utf8"),
    ]),
  );
  const { outside, state } = checkImports(sources);

  it("finds engine modules to check", () => {
    expect(files.length).toBeGreaterThan(30);
  });

  for (const [rel, violations] of outside) {
    it(`${rel} imports nothing outside src/`, () => {
      expect(violations, `boundary violations in ${rel}`).toEqual([]);
    });
  }

  it("keeps federal and state implementations independent", () => {
    expect(state).toEqual([]);
  });
});

const federal = "federal/1040/deductions.ts";
const california = "../../state/ca/540/taxableIncome.js";
const filingInfo = 'import type { StateSpec } from "./state/index.js"; import "./registry.js";';
const deductions = `
  import "../state/ca/schedule-ca/standardDeduction.js";
  import "../state/ca/schedule-ca-540nr/fromScheduleCa.js";
`;

/* The same four exceptions as the real tree, so each example changes just one thing. */
function planted(files: Record<string, string>): string[] {
  const sources = new Map(
    Object.entries({
      "registry.ts": 'import "./state/index.js";',
      "filingInfo.ts": filingInfo,
      "deductions/evaluate.ts": deductions,
      "state/index.ts": 'import "./ca/index.js";',
      ...files,
    }),
  );
  return checkImports(sources).state;
}

describe("state import examples", () => {
  it.each([
    `import { x } from "${california}";`,
    `import type { X } from "${california}";`,
    `import { type X } from "${california}";`,
    `import "${california}";`,
    `export { x } from "${california}";`,
    `export * from "${california}";`,
    `export * as ca from "${california}";`,
    `export type { X } from "${california}";`,
    `async function load() { return import("${california}"); }`,
    `const data = import(\`${california}\`);`,
    `const data = import("${california}", { with: { type: "json" } });`,
    `type X = import("${california}").X;`,
  ])("refuses %s", (statement) => {
    expect(planted({ [federal]: statement })).toEqual([
      expect.stringContaining(`${federal}:1 → state/ca/540/taxableIncome.ts`),
    ]);
  });

  it.each([
    [federal, "../../state/ca", "state/ca/index.ts"],
    [federal, "../../state/ca/540/catalog.json", "state/ca/540/catalog.json"],
    [federal, "../../state/index.js", "state/index.ts"],
    ["state/tx/index.ts", "../ca/index.js", "state/ca/index.ts"],
    ["state/ca/index.ts", "../tx/index.js", "state/tx/index.ts"],
    ["state/index.ts", "./ca/540/spec.js", "state/ca/540/spec.ts"],
    ["unused.ts", "./state/ca/index.js", "state/ca/index.ts"],
  ])("refuses %s importing %s", (file, spec, target) => {
    expect(planted({ [file]: `import "${spec}";` })).toEqual([
      expect.stringContaining(`${file}:1 → ${target}`),
    ]);
  });

  it("reports a forbidden re-export at its source, once", () => {
    expect(
      planted({
        [federal]: 'import "../../facts/index.js";',
        "state/ca/index.ts": 'import "../../facts/index.js";',
        "facts/index.ts": 'export * from "../state/index.js";',
      }),
    ).toEqual([expect.stringContaining("facts/index.ts:1 → state/index.ts")]);
  });

  it("does not let an exception grow to a third file", () => {
    expect(
      planted({
        "deductions/evaluate.ts": deductions + 'import "../state/ca/540/spec.js";',
      }),
    ).toEqual([expect.stringContaining("deductions/evaluate.ts:4 → state/ca/540/spec.ts")]);
  });

  it("allows only a type dependency on the joined state registry in filingInfo", () => {
    expect(planted({ "filingInfo.ts": 'import "./state/index.js";' })).toEqual([
      expect.stringContaining("filingInfo.ts:1 → state/index.ts"),
    ]);
  });

  it("refuses even a type import from an individual state in filingInfo", () => {
    expect(
      planted({
        "filingInfo.ts": filingInfo + '\nimport type { CA_SPECS } from "./state/ca/index.js";',
      }),
    ).toEqual([expect.stringContaining("filingInfo.ts:2 → state/ca/index.ts")]);
  });

  it.each([
    [federal, "../../registry.js", "registry.ts → state/index.ts"],
    [federal, "../../index.js", "index.ts → registry.ts → state/index.ts"],
    ["state/tx/index.ts", "../../deductions/evaluate.js", "deductions/evaluate.ts → state/ca/"],
  ])("follows type-only imports from %s through %s", (file, spec, chain) => {
    expect(
      planted({
        [file]: `import type { X } from "${spec}";`,
        "index.ts": 'export type { X } from "./registry.js";',
      }),
    ).toEqual([expect.stringContaining(`${file} → ${chain}`)]);
  });

  it("counts distinct files behind a shared import and reports only the shortest chain", () => {
    const errors = planted({
      "federal/long.ts": 'import "./short.js"; import "./other.js";',
      "federal/short.ts": 'import "../resolverInputs.js";',
      "federal/other.ts": 'import "./short.js"; import "./long.js";',
      "resolverInputs.ts": 'import "./registry.js";',
    });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("3 files");
    expect(errors[0]).toContain(
      "federal/short.ts → resolverInputs.ts → registry.ts → state/index.ts",
    );
  });

  it("counts same-state importers and shows the line leading to the exception", () => {
    const errors = planted({
      "state/ca/index.ts": 'import "./helper.js";',
      "state/ca/helper.ts": 'import "../../money.js";\nimport "../../registry.js";',
    });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain("2 files");
    expect(errors[0]).toContain("state/ca/helper.ts:2");
  });

  it("asks to remove a stale exception without following it", () => {
    expect(planted({ "registry.ts": "", [federal]: 'import "../../registry.js";' })).toEqual([
      expect.stringContaining("Remove the unused exception registry.ts → state/index.ts"),
    ]);
  });

  it("allows shared types, federal rules, local helpers and import-like text", () => {
    expect(
      planted({
        [federal]: `
        import type { FilingInfo } from "../../filingInfo.js";
        import "../schedule-a/stateIncomeTax.js";
        // import "${california}";
        const text = 'import "${california}";';
      `,
        "state/ca/index.ts": `
        import "../../federal/1040/deductions.js";
        import "../../money.js";
        import "./540/spec.js";
      `,
      }),
    ).toEqual([]);
  });
});
