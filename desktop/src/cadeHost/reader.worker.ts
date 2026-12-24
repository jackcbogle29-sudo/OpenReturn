/*
 * The Web Worker that reads files, as cade/src/mastra/documents/readerProcess.ts does in a
 * process. It has no database and no key, and asks for nothing but files of this app.
 */
import { worksFor } from "../../../cade/src/mastra/documents/readerJob";
import type { Sent } from "./apart";
import { spend } from "./spend";

const work = worksFor(async (said) => self.postMessage({ said } satisfies Sent));
self.addEventListener("message", ({ data }) => work(data));
/* What nobody caught leaves the reader in an unknown state. A process ends by itself then. */
self.addEventListener("unhandledrejection", () => spend());
