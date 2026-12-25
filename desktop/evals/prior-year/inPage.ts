/* The page's half of the prior-year eval: one filed return, through the app's one reader. */
import { readReturnPdf } from "../../src/core/filedReturn";
import { FilingStore } from "../../src/core/filingStore";
import type { ModelConfig } from "../../src/core/llm";
import { createTauriKernel } from "../../src/kernel/tauriKernel";
import type { TimedReading } from "./reading";

export async function readReturn(args: {
  model: ModelConfig;
  filename: string;
  base64: string;
}): Promise<TimedReading> {
  const kernel = createTauriKernel();
  await new FilingStore(kernel).loadSettings();
  const started = Date.now();
  const reading = await readReturnPdf({
    kernel,
    model: args.model,
    filename: args.filename,
    bytes: Uint8Array.from(atob(args.base64), (char) => char.charCodeAt(0)),
  });
  return { ...reading, durationMs: Date.now() - started };
}
