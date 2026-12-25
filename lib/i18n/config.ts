/**
 * The languages of the interface. Only Portuguese, on purpose: whoever uses
 * this app does not read English, and a language switch would be one more
 * thing to press by mistake. To add one, add it here and in `messages/`.
 */
export const locales = ["pt-PT"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "pt-PT";

export function hasLocale(value: string | undefined): value is Locale {
  return locales.some((locale) => locale === value);
}
