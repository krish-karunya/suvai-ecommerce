// ESLint flat config. Standards: docs/04-architecture.md §14.1 (ADR-016).
import { fixupPluginRules } from "@eslint/compat";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import tseslint from "typescript-eslint";

/** Packages that pure domain code must never import (architecture §5, §14.1). */
const FRAMEWORK_AND_DB = [
  "next",
  "next/*",
  "react",
  "react-dom",
  "react/*",
  "mongoose",
  "mongodb",
  "@/server",
  "@/server/*",
  "@/ui",
  "@/ui/*",
];

/** eslint-plugin-import, inside the Next.js config, still calls functions that ESLint 10 removed. */
function withFixedImportPlugin(config) {
  const plugin = config.plugins?.import;
  return plugin ? { ...config, plugins: { ...config.plugins, import: fixupPluginRules(plugin) } } : config;
}

export default defineConfig([
  ...nextVitals.map(withFixedImportPlugin),
  ...nextTs,

  // Type-aware strict rules for all TypeScript files.
  {
    files: ["**/*.{ts,tsx,mts}"],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      "@typescript-eslint/no-import-type-side-effects": "error",
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/ban-ts-comment": ["error", { "ts-expect-error": "allow-with-description" }],
      "import/order": [
        "error",
        {
          groups: ["builtin", "external", "internal", ["parent", "sibling", "index"], "type"],
          pathGroups: [{ pattern: "@/**", group: "internal" }],
          "newlines-between": "always",
          alphabetize: { order: "asc", caseInsensitive: true },
        },
      ],
      "import/no-duplicates": "error",
      eqeqeq: ["error", "always"],
      "no-console": "error",
    },
  },

  // Domain logic stays pure: no framework, database or UI imports.
  {
    files: ["src/domain/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: FRAMEWORK_AND_DB, message: "src/domain must stay framework- and database-free." },
          ],
        },
      ],
    },
  },

  // UI code never imports server or database code.
  {
    files: ["src/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["mongoose", "mongodb", "@/server", "@/server/*"],
              message: "UI code must not import server code.",
            },
          ],
        },
      ],
    },
  },

  // Mongoose types its plain option objects ({ type: String, … }) as classes, but literals are its
  // documented way to write a schema. It also has its own name for Date, which confuses the rule.
  {
    files: ["src/server/**/*.ts", "tests/api/**/*.ts", "tests/e2e/server.mts"],
    rules: { "@typescript-eslint/no-unsafe-class-instance-assignment": "off" },
  },

  // Tests may log while debugging and use non-null assertions on fixtures.
  {
    files: ["tests/**/*.{ts,tsx}", "**/*.test.{ts,tsx}"],
    rules: { "@typescript-eslint/no-non-null-assertion": "off" },
  },

  // Config files in plain JavaScript are not type-checked.
  {
    files: ["**/*.{js,mjs,cjs}"],
    extends: [tseslint.configs.disableTypeChecked],
  },

  // Must stay last: turns off rules that conflict with Prettier.
  prettier,

  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
  ]),
]);
