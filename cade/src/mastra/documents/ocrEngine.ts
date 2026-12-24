import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { gunzipSync } from "node:zlib";
import { engineFiles } from "./install";

/*
 * The OCR engine and its language data, as files of npm packages. The desktop app's page gets
 * both from the app itself (desktop/src/cadeHost/ocrEngine.ts).
 */

export type Answer = { status: "resolve" | "reject" | "progress"; data: unknown };
export interface Engine {
  dispatchHandlers(packet: object, answer: (answer: Answer) => void): void;
}
interface Script extends Engine {
  setAdapter(adapter: { getCore: unknown }): void;
}

const load = createRequire(import.meta.url);

/* A new engine, with nothing loaded. */
export async function newEngine(): Promise<{ engine: Engine; data: Uint8Array }> {
  const { script, core, language } = engineFiles();
  /* The script is the engine that it holds, so a new engine is a new copy of it. */
  delete load.cache[script];
  const [engine, getCore] = [load(script) as Script, load(core)];
  /* It keeps the core that it finds here, and would keep to itself that there is none. */
  await getCore(1, undefined, { progress: () => {} });
  engine.setAdapter({ getCore });
  return { engine, data: gunzipSync(readFileSync(language)) };
}
