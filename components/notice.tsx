import type { ReactNode } from "react";

interface NoticeProps {
  readonly title: string;
  readonly description: string;
  /** One thing to press, or nothing. */
  readonly children?: ReactNode;
}

/** A full screen with one message in large text and at most one button. */
export function Notice({ title, description, children }: NoticeProps) {
  return (
    <div role="alert" className="flex min-h-dvh flex-col bg-background px-6 pt-safe pb-safe">
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 py-8">
        <h1 className="text-4xl leading-tight font-bold text-balance">{title}</h1>
        <p className="text-2xl leading-normal text-pretty">{description}</p>
      </div>
      <div className="mx-auto w-full max-w-xl">{children}</div>
    </div>
  );
}
