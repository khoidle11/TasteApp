import { defineConfig } from "vitest/config";

// Next preserves JSX for its compiler. Tests import the same route components directly.
export default defineConfig({ oxc: { jsx: { runtime: "automatic" } } });
