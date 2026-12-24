/*
 * The Web Worker that reads files, as cade/src/mastra/documents/readerProcess.ts does in a
 * process. It has no database and no key, and asks for nothing but files of this app.
 */
import { worksFor } from "../../../cade/src/mastra/documents/readerJob";
import type { Sent } from "./apart";

const work = worksFor(async (said) => self.postMessage({ said } satisfies Sent));
self.addEventListener("message", ({ data }) => work(data));
