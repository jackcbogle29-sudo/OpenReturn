import { fork } from "node:child_process";
import type { Job, Said } from "./readerJob";

/*
 * One who reads files apart from this thread, and can be stopped whatever it does: on a server
 * a process of its own (readerProcess.ts), and its memory goes with it. The desktop app's page
 * can't start one, and puts a Web Worker in its place (desktop/src/cadeHost/apart.ts).
 */
export interface Apart {
  /* Has it read a file: `hear` gets what it says, `over` is told when it ends before it is done. */
  work(job: Job, hear: (said: Said) => void, over: () => void): void;
  /* Nobody listens any more, and it does not keep the server from its end. */
  rest(): void;
  stop(): void;
  isThere(): boolean;
  /* Once it has ended: why, for the log, and whether the file broke it, as damaged ones do. */
  ending(): { why: unknown; isBroken: boolean };
}

/* Not one that was stopped, by us or for want of memory. */
const BROKEN = new Set<string>(["SIGSEGV", "SIGBUS", "SIGILL", "SIGFPE", "SIGABRT"]);

export async function start(): Promise<Apart> {
  const { nodeFor, PROGRAM, SERVE } = await import("./readerProcess");
  const child = fork(PROGRAM, [SERVE], {
    ...nodeFor(PROGRAM),
    /* Parsers quote the file on the console. What the log should say comes as a message. */
    stdio: ["ignore", "ignore", "ignore", "ipc"],
    serialization: "advanced",
  });
  child.on("error", ({ code }: NodeJS.ErrnoException) =>
    console.error(`[documents] the reader could not be started: ${code}`),
  );
  /* A process that waits for a file does not keep the server from its end; one that works does. */
  function hold(isHeld: boolean) {
    const way = isHeld ? "ref" : "unref";
    child[way]();
    child.channel?.[way]();
  }
  return {
    work(job, hear, over) {
      hold(true);
      child.once("close", over).on("message", hear);
      child.send(job, () => {});
    },
    rest() {
      child.removeAllListeners("message").removeAllListeners("close");
      hold(false);
    },
    stop: () => void child.kill("SIGKILL"),
    isThere: () => child.connected,
    ending() {
      const { signalCode, exitCode } = child;
      const isBroken = signalCode ? BROKEN.has(signalCode) : Number(exitCode) > 128;
      return { why: signalCode ?? exitCode, isBroken };
    },
  };
}
