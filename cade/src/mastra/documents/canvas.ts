import type { Canvas, Image } from "@napi-rs/canvas";

/*
 * What pictures are decoded and pages are drawn with: on a server a library, in the desktop
 * app's page the browser (desktop/src/cadeHost/canvas.ts). Its decoder ends the process it runs
 * in on some damaged files: the one that reads files (readerProcess.ts), never the server.
 */

export type { Canvas, Image };

export async function canvasOf(width: number, height: number): Promise<Canvas> {
  const { createCanvas } = await import("@napi-rs/canvas");
  return createCanvas(width, height);
}

/* The picture, turned as its EXIF tag says, or nothing when it is damaged or has more pixels than `most`. */
export async function imageIn(bytes: Uint8Array, most: number): Promise<Image | undefined> {
  const image = new (await import("@napi-rs/canvas")).Image();
  let isDamaged = false;
  image.onerror = () => (isDamaged = true);
  image.src = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (isDamaged || !image.width || image.width * image.height > most) return undefined;
  await image.decode().catch(() => (isDamaged = true));
  return isDamaged ? undefined : image;
}

/* How many parts a page may have. Here the process is watched instead (readerProcess.ts). */
export const PARTS = Infinity;

/* What pdf.js has to be told, to draw a page on such a canvas. */
export async function drawing() {
  const { createIsomorphicCanvasFactory } = await import("unpdf");
  return { CanvasFactory: await createIsomorphicCanvasFactory(() => import("@napi-rs/canvas")) };
}
