import type { Locale } from "@/lib/i18n/config";
import ptPT from "@/messages/pt-PT/reading.json";

export type ReadingMessages = typeof ptPT;

const messages = { "pt-PT": ptPT } satisfies Record<Locale, ReadingMessages>;

export function getReadingMessages(locale: Locale): ReadingMessages {
  return messages[locale];
}
