"use client";

import { useParams } from "next/navigation";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { defaultLocale, hasLocale } from "@/lib/i18n/config";
import { getCommonMessages } from "@/lib/i18n/messages";

export default function ErrorPage() {
  const { lang } = useParams<{ lang?: string }>();
  const messages = getCommonMessages(hasLocale(lang) ? lang : defaultLocale).error;

  return (
    <Notice title={messages.title} description={messages.description}>
      <Button size="large" onClick={() => window.location.reload()}>
        {messages.retry}
      </Button>
    </Notice>
  );
}
