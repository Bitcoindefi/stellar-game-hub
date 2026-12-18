// El path-to-regexp que trae Next (el mismo que compila los matchers y las
// redirecciones). No viene con tipos; los tests usan sólo esta función.
declare module "next/dist/compiled/path-to-regexp" {
  export function pathToRegexp(path: string): RegExp;
}
