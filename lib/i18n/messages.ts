import ptPT from "@/messages/pt-PT/common.json";
import type { Locale } from "./config";

export type CommonMessages = typeof ptPT;

// `satisfies` makes a missing or misspelled key in any language a type error.
const common = { "pt-PT": ptPT } satisfies Record<Locale, CommonMessages>;

export function getCommonMessages(locale: Locale): CommonMessages {
  return common[locale];
}
