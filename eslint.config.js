import js from "@eslint/js";
import globals from "globals";
import react from "eslint-plugin-react";
import hooks from "eslint-plugin-react-hooks";

export default [
  { ignores: [".tools/**", "target/**", "src/main/resources/static/**"] },
  js.configs.recommended,
  {
    files: ["harness/**/*.{js,mjs}", "tests/**/*.{js,mjs}", "eslint.config.js"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["tests/**/*.js"],
    languageOptions: { globals: { document: "readonly" } },
  },
  {
    files: ["ui/**/*.{jsx,js,mjs}"],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { react, "react-hooks": hooks },
    rules: {
      ...hooks.configs.recommended.rules,
      "react/jsx-uses-react": "error",
      "react/jsx-uses-vars": "error",
      "react/jsx-no-undef": "error",
      "react/jsx-no-duplicate-props": "error",
      eqeqeq: ["error", "always", { null: "ignore" }],
      "no-restricted-imports": [
        "error",
        { patterns: ["node:*", "**/harness/**", "**/tests/**", "**/src/**"] },
      ],
    },
  },
  {
    files: ["ui/**/*.{js,jsx,mjs}"],
    ignores: ["ui/api.js"],
    rules: {
      "no-restricted-globals": [
        "error",
        { name: "fetch", message: "Use ui/api.js" },
      ],
      "no-restricted-properties": [
        "error",
        ...["window", "globalThis", "self"].map((object) => ({
          object,
          property: "fetch",
          message: "Use ui/api.js",
        })),
      ],
    },
  },
];
