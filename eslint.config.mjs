import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Builds de juegos: los de terceros van sin modificar y los propios son
    // scripts sueltos de navegador, fuera del código de la app.
    "public/games/**",
    // Scripts, parches y shells de los ports web: tienen que quedar iguales a
    // los que armaron el build que sirve el hub (ver ports/README.md).
    "ports/**",
    // Lo que compila cargo.
    "contracts/target/**",
  ]),
]);

export default eslintConfig;
