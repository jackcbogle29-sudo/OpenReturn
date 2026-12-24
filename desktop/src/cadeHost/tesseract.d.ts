/* The parts of the OCR packages that have no types of their own. */
declare module "tesseract.js/src/worker-script/index.js" {
  const script: {
    setAdapter(adapter: { getCore: unknown }): void;
    dispatchHandlers: import("../../../cade/src/mastra/documents/ocrEngine").Engine["dispatchHandlers"];
  };
  export default script;
}
declare module "tesseract.js-core/tesseract-core-simd-lstm.js" {
  const core: (settings: object) => Promise<unknown>;
  export default core;
}
