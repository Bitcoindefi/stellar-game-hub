"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { localePath } from "@/lib/i18n/config";
import { useLang } from "./I18nProvider";

/**
 * Link interno: igual que el de Next, pero antepone el idioma actual. Toda
 * navegación dentro del hub usa este, así nadie se cae del idioma que eligió.
 */
export function Link({ href, ...props }: Omit<ComponentProps<typeof NextLink>, "href"> & { href: string }) {
  const lang = useLang();
  return <NextLink href={localePath(lang, href)} {...props} />;
}
