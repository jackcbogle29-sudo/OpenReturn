/*
 * Stands in for cade/src/mastra/documents/apart.ts: one who reads files apart from the page's
 * own thread. A page can start no process, so it is a Web Worker: the window goes on while it
 * works, and it can be ended whatever it does. A page can't limit the memory of a worker; what
 * bounds that here are the reader's own limits on pixels (decode.ts, pdfFile.ts).
 */
import type { Apart } from "../../../cade/src/mastra/documents/apart";
import type { Said } from "../../../cade/src/mastra/documents/readerJob";

/*
 * What the worker sends: what the reader says, or that it is of no more use (ocrEngine.ts).
 * pdf.js, which finds itself in a worker, sends a message of its own.
 */
export type Sent = { said: Said } | { spent: true };

export async function start(): Promise<Apart> {
  const worker = new Worker(new URL("./reader.worker.ts", import.meta.url), { type: "module" });
  let why: string | undefined;
  let whenOver: (() => void) | undefined;
  function end(reason: string) {
    if (why) return;
    why = reason;
    worker.terminate();
    whenOver?.();
  }
  worker.addEventListener("error", (event) => {
    /* Its words may quote the document. */
    event.preventDefault();
    end("an error of the worker");
  });
  let hear: ((said: Said) => void) | undefined;
  worker.addEventListener("message", ({ data }: MessageEvent<Sent | object>) => {
    if ("spent" in data) end("the OCR engine failed");
    else if ("said" in data) hear?.(data.said);
  });
  return {
    work(job, whoHears, over) {
      hear = whoHears;
      whenOver = over;
      worker.postMessage(job);
    },
    rest() {
      hear = undefined;
      whenOver = undefined;
    },
    stop: () => end("stopped"),
    isThere: () => !why,
    ending: () => ({ why, isBroken: false }),
  };
}
