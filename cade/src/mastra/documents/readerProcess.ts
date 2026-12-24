import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import { type Said, worksFor } from "./readerJob";

/*
 * The process that reads files, one after the other: apart.ts starts it, sends it jobs, and
 * ends it when one takes too long (reader.ts).
 *
 * It loads this module and what this imports. So nothing here may be shared with the
 * server's own modules but types: a bundler puts what is shared into the server's file, and
 * this process would load, and start, the server.
 */

/* For the server, which has to load this as one module: how to start a process on it. */
export { nodeFor } from "./install";
/* This module as a file, wherever a build has put it. */
export const PROGRAM = fileURLToPath(import.meta.url);
/* Told to the process that is to serve: the server loads this module too, to learn where it is. */
export const SERVE = "read-documents";

const say = (said: Said) => new Promise<void>((done) => process.send!(said, () => done()));

/*
 * The most memory that it may take, in bytes. A page takes half a gigabyte, and one that was
 * scanned at 1200 dots an inch takes two. The limits that a Node knows leave out what a canvas
 * takes, so the process is watched as a whole, by a thread of its own: this one may be busy for
 * minutes. It also ends the process when the server has gone.
 */
const MEMORY = 3 * 1024 ** 3;
const WATCH = `
  const parent = process.ppid;
  setInterval(() => {
    if (process.memoryUsage.rss() > ${MEMORY} || process.ppid !== parent)
      process.kill(process.pid, "SIGKILL");
  }, 100);
`;

function serve() {
  new Worker(WATCH, { eval: true }).unref();
  process.on("disconnect", () => process.exit());
  process.on("message", worksFor(say));
}

if (process.argv[2] === SERVE) serve();
