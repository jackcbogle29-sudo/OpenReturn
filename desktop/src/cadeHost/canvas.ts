/*
 * Stands in for cade/src/mastra/documents/canvas.ts, in the worker that reads files: the
 * browser's own decoder and canvas.
 */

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

/* What pdf.js draws on. Its own makes elements of a document, and a worker has none. */
class CanvasFactory {
  create(width: number, height: number) {
    const canvas = new OffscreenCanvas(width, height);
    return { canvas, context: canvas.getContext("2d", { willReadFrequently: true }) };
  }
  reset(held: { canvas: OffscreenCanvas }, width: number, height: number) {
    Object.assign(held.canvas, { width, height });
  }
  destroy(held: { canvas: OffscreenCanvas | null; context: unknown }) {
    if (held.canvas) Object.assign(held.canvas, { width: 0, height: 0 });
    Object.assign(held, { canvas: null, context: null });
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
