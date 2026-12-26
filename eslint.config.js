import js from "@eslint/js";
import globals from "globals";
import { defineConfig } from "eslint/config";
import tseslint from "@typescript-eslint/eslint-plugin";
import tsparser from "@typescript-eslint/parser";

export default defineConfig([
  {
    ignores: [".claude/worktrees/**", ".svelte-kit/**", "build/**", "playwright.config.ts"]
  },
  {
    files: ["**/*.{js,mjs,cjs}"],
    plugins: { js },
    extends: ["js/recommended"],
    languageOptions: {
      globals: {
        ...globals.browser,
        $state: "readonly",
        $derived: "readonly",
        $effect: "readonly",
        $props: "readonly"
      }
    }
  },
  {
    files: ["**/*.{ts,mts,cts}"],
    plugins: {
      "@typescript-eslint": tseslint
    },
    languageOptions: {
      parser: tsparser,
      parserOptions: {
        project: true
      },
      globals: {
        ...globals.browser,
        $state: "readonly",
        $derived: "readonly",
        $effect: "readonly",
        $props: "readonly"
      }
    },
    rules: {
      ...tseslint.configs.recommended.rules,
      "@typescript-eslint/no-explicit-any": "error"
    }
  }
]);
