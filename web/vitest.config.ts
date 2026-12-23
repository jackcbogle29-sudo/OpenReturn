import { defineConfig } from "vitest/config";

/* "@/" as in tsconfig.json, so that a test can render a component. */
export default defineConfig({ resolve: { alias: { "@": import.meta.dirname } } });
