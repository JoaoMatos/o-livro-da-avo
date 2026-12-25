import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BookReader } from "@/components/book-reader";
import { Notice } from "@/components/notice";
import { hasLocale } from "@/lib/i18n/config";
import { isAccessKey } from "@/lib/reading/access";
import { getReadingMessages, type ReadingMessages } from "@/lib/reading/messages";

export default async function HomePage({ params, searchParams }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const messages = getReadingMessages(lang);

  return (
    <Suspense
      fallback={
        <p role="status" className="fixed inset-0 grid place-items-center bg-deep text-3xl font-bold text-white">
          {messages.opening}
        </p>
      }
    >
      <PersonalLink searchParams={searchParams} messages={messages} />
    </Suspense>
  );
}

interface PersonalLinkProps {
  readonly searchParams: PageProps<"/[lang]">["searchParams"];
  readonly messages: ReadingMessages;
}

/** The app opens only through the personal link: `/pt-PT?chave=...`. */
async function PersonalLink({ searchParams, messages }: PersonalLinkProps) {
  const { chave } = await searchParams;
  if (typeof chave !== "string" || !isAccessKey(chave)) return <Notice {...messages.problems.wrong_link} />;

  return <BookReader accessKey={chave} messages={messages} />;
}
