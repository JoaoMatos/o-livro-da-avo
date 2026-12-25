import { lang } from "next/root-params";
import { Notice } from "@/components/notice";
import { defaultLocale, hasLocale } from "@/lib/i18n/config";
import { getCommonMessages } from "@/lib/i18n/messages";

export default async function NotFound() {
  const requested = await lang();
  const messages = getCommonMessages(hasLocale(requested) ? requested : defaultLocale).notFound;

  return <Notice title={messages.title} description={messages.description} />;
}
