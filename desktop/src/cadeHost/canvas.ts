/*
 * Stands in for cade/src/mastra/documents/canvas.ts, in the worker that reads files: the
 * browser's own decoder and canvas.
 */
import { spend } from "./spend";

export async function canvasOf(width: number, height: number): Promise<OffscreenCanvas> {
  const canvas = new OffscreenCanvas(width, height);
  /* Its pixels are read back, so they are better off in memory than on a graphics card. */
  canvas.getContext("2d", { willReadFrequently: true });
  return canvas;
}

export async function imageIn(bytes: Uint8Array, most: number): Promise<ImageBitmap | undefined> {
  try {
    const image = await createImageBitmap(new Blob([bytes as Uint8Array<ArrayBuffer>]), {
      imageOrientation: "from-image",
    });
    return image.width * image.height > most ? undefined : image;
  } catch {
    return undefined;
  }
}

/*
 * A busy drawing has some hundred thousand parts. A file of a few kilobytes can name a hundred
 * million, and they would fill the window's memory before the first is drawn.
 */
export const PARTS = 1_000_000;

/*
 * The most pixels that a page may be drawn on at once: 30 letter pages at 300 dots an inch, a
 * gigabyte. A page asks for one canvas for each group in a group, and can ask for thousands.
 */
const PIXELS = 250_000_000;
let held = 0;
function hold(pixels: number) {
  held += pixels;
  if (held <= PIXELS) return;
  spend();
  throw new RangeError("too many canvases for a page");
}

/* What pdf.js draws on. Its own makes elements of a document, and a worker has none. */
class CanvasFactory {
  create(width: number, height: number) {
    hold(width * height);
    const canvas = new OffscreenCanvas(width, height);
    return { canvas, context: canvas.getContext("2d", { willReadFrequently: true }) };
  }
  reset({ canvas }: { canvas: OffscreenCanvas }, width: number, height: number) {
    hold(width * height - canvas.width * canvas.height);
    Object.assign(canvas, { width, height });
  }
  destroy(drawn: { canvas: OffscreenCanvas | null; context: unknown }) {
    const { canvas } = drawn;
    if (canvas) {
      held -= canvas.width * canvas.height;
      Object.assign(canvas, { width: 0, height: 0 });
    }
    Object.assign(drawn, { canvas: null, context: null });
  }
}

/* As pdf.js does in Node: filters are SVG in a document, and pages are drawn without them. */
class FilterFactory {
  addFilter = () => "none";
  addHCMFilter = () => "none";
  addAlphaFilter = () => "none";
  addLuminosityFilter = () => "none";
  addHighlightHCMFilter = () => "none";
  destroy = () => {};
}

/* The rest is what pdf.js takes for itself in Node, so that a page looks the same here. */
export const drawing = async () => ({
  CanvasFactory,
  FilterFactory,
  disableFontFace: true,
  isOffscreenCanvasSupported: false,
  isImageDecoderSupported: false,
});
