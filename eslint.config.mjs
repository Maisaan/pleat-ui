import js from "@eslint/js"
import router from "@tanstack/eslint-plugin-router"
import { defineConfig, globalIgnores } from "eslint/config"
import hooks from "eslint-plugin-react-hooks"
import ts from "typescript-eslint"

export default defineConfig(
  globalIgnores(["dist", "src/routeTree.gen.ts", "public"]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [js.configs.recommended, ts.configs.recommended, router.configs["flat/react-recommended"]],
    plugins: { "react-hooks": hooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
    },
  },
)
