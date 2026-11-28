// ESLint for the frontend, the end-to-end tests and the Node scripts.
// Formatting is left to Prettier: eslint-config-prettier switches off the rules it owns.
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/coverage/**",
      "test-results/**",
      "playwright-report/**",
      "frontend/src/api/schema.d.ts",
      "course/**",
      "community_contributions/**",
      "docs/mockups/**",
      ".venv/**",
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      complexity: ["error", 15],
    },
  },
  {
    files: ["frontend/src/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["e2e/**/*.ts", "scripts/**/*.mjs", ".claude/hooks/**/*.mjs", "*.{js,mjs,ts}", "frontend/*.ts"],
    languageOptions: { globals: globals.node },
  },
  {
    // Playwright fixtures must destructure their first argument, so a fixture that uses no
    // other fixtures is written `async ({}, use) => ...`.
    files: ["e2e/**/*.ts"],
    rules: { "no-empty-pattern": ["error", { allowObjectPatternsAsParameters: true }] },
  },
  prettier,
);
