import { PDFDocument } from "@cantoo/pdf-lib";
import { expect, it, vi } from "vitest";
import { readDocument } from "../../src/mastra/documents/read";
import { fileWith, readerLimitCases } from "../unit/mastra/documents/pages";

/*
 * Files of a few kilobytes that would hang the server or take all of its memory, read as an
 * upload is: the page costs itself, the pages around it are read, and the server's own thread
 * answers all the while.
 */

it.each(readerLimitCases)(
  "gives up a page that %s, and answers meanwhile",
  async (_, hostile) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const file = await fileWith(hostile);
    /* The first file starts the process, which loads what reads it. */
    await readDocument(await (await PDFDocument.create()).save());
    let [last, longest] = [performance.now(), 0];
    const beat = setInterval(() => {
      longest = Math.max(longest, performance.now() - last);
      last = performance.now();
    }, 10);
    const read = await readDocument(file);
    clearInterval(beat);
    expect(read).toMatchObject({
      pages: [{ number: 1 }, { number: 2, refused: "failed" }, { number: 3 }],
    });
    expect(read).not.toMatchObject({ pages: [{}, {}, { refused: expect.anything() }] });
    expect(longest).toBeLessThan(1_000);
    expect(log.mock.calls).toEqual([["[documents] the reader ended on page 2: SIGKILL"]]);
    log.mockRestore();
  },
  /* The reader's own limit for a page is two minutes. */
  180_000,
);
