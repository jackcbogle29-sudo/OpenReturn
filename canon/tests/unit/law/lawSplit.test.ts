import { createClient } from "@libsql/client";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, expect, it } from "vitest";

const dir = mkdtempSync(join(tmpdir(), "canon-law-split-"));
process.env.LAW_DB_DIR = dir;
const { lawSplitCommand } = await import("../../../scripts/corpus/lawSplit");
afterAll(() => rmSync(dir, { recursive: true, force: true }));

it("splits only jurisdictions found in the old file", async () => {
  const file = join(dir, "old.db");
  const db = createClient({ url: "file:" + file });
  await db.execute("CREATE TABLE ref_documents(doc_id TEXT PRIMARY KEY,sha256 TEXT)");
  await db.execute("INSERT INTO ref_documents VALUES ('usc-26-2025','0')");
  db.close();
  await lawSplitCommand.run([file]);
  expect(existsSync(join(dir, "federal.db"))).toBe(true);
  expect(existsSync(join(dir, "ca.db"))).toBe(false);
  expect(existsSync(join(dir, "tx.db"))).toBe(false);
});
