import firebaseRulesPlugin from "@firebase/eslint-plugin-security-rules";

export default [
  {
    ignores: ["dist/**/*", "node_modules/**/*", "backend/**/*", "ml/**/*", "tests/**/*"],
  },
  firebaseRulesPlugin.configs["flat/recommended"],
];
