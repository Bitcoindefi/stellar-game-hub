const SLUG = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
const HEX_64 = /^[0-9a-f]{64}$/;

/** La misma regla que el contrato: 3 a 40 letras minúsculas, números y guiones, sin guion en las puntas. */
export const isSlug = (value: unknown): value is string => typeof value === "string" && SLUG.test(value);
export const isHash = (value: unknown): value is string => typeof value === "string" && HEX_64.test(value);
