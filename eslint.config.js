import taste from "./tools/standards/index.mjs";
import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/build/**",
      "**/coverage/**",
      "**/node_modules/**",
      "**/.next/**",
      "**/.expo/**",
      ".turbo/**",
      "eslint.config.js"
    ]
  },
  { plugins: { taste } },
  {
    files: ["apps/api/src/**/*.ts"],
    ignores: ["apps/api/src/events.ts"],
    rules: { "taste/safe-log": "error" }
  },
  {
    files: ["apps/api/src/**/*.ts"],
    ignores: ["apps/api/src/prisma-*-repository.ts", "apps/api/src/prisma-client.ts"],
    rules: { "taste/prisma-adapter": "error" }
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      ecmaVersion: 2022,
      globals: {
        ...globals.node
      },
      parserOptions: {
        project: true,
        tsconfigRootDir: import.meta.dirname
      }
    },
    rules: {
      "@typescript-eslint/consistent-type-definitions": ["error", "type"]
    }
  }
);
