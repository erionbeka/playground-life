import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

// Shared utility exports are explicitly annotated at their declaration when they intentionally share a module with React components.
export default tseslint.config(
  { ignores: ["dist/**", "android/**/build/**", "node_modules/**", "coverage/**", "vendor/**"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true, allowExportNames: ["getBuildTemplate", "getBuildPieceOptions", "useApp", "useLanguage", "hasEngineComponent", "ENGINE_COMPONENTS", "GENERIC_ENGINE_FALLBACK"] }],
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  {
    files: ["src/components/ui/**/*.tsx"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
);
