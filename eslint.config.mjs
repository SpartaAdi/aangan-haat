import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const config = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    ignores: [".next/**", "node_modules/**", "public/sw.js", "public/swe-worker*.js", "playwright-report/**", "test-results/**", "coverage/**", "next-env.d.ts", "docs/plans/fable/source/**"],
  },
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    // CLAUDE.md: zero hard-coded user-facing strings. Everything goes through messages/*.json.
    files: ["src/app/**/*.tsx", "src/components/**/*.tsx"],
    ignores: ["**/*.test.tsx"],
    rules: {
      "react/jsx-no-literals": [
        "error",
        {
          noStrings: true,
          ignoreProps: true,
          allowedStrings: ["·", "₹", "/", "×", "—", "–", "+91", "★", "✓", "•", "%", ":", "(", ")"],
        },
      ],
    },
  },
];

export default config;
