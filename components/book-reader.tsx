"use client";

import { useEffect, useRef, useState } from "react";
import { CameraView } from "@/components/camera-view";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import type { CameraProblem } from "@/lib/reading/camera";
import { type ReadingProblem, requestReading } from "@/lib/reading/client";
import type { ReadingMessages } from "@/lib/reading/messages";
import { useInstallable } from "@/lib/reading/use-installable";
import { useWakeLock } from "@/lib/reading/use-wake-lock";

type Stage =
  | { readonly name: "camera"; readonly retry: boolean }
  | { readonly name: "translating" }
  | { readonly name: "result"; readonly paragraphs: readonly string[] }
  | { readonly name: "reading_problem"; readonly problem: ReadingProblem; readonly photo: Blob }
  | { readonly name: "camera_problem"; readonly problem: CameraProblem };

interface BookReaderProps {
  readonly accessKey: string;
  readonly messages: ReadingMessages;
}

/** The whole app: point the camera, read the text in Portuguese, repeat. */
export function BookReader({ accessKey, messages }: BookReaderProps) {
  const [stage, setStage] = useState<Stage>({ name: "camera", retry: false });
  useWakeLock();
  useInstallable(accessKey);

  async function translate(photo: Blob) {
    setStage({ name: "translating" });
    const result = await requestReading(photo, accessKey);
    if (!result.ok) setStage({ name: "reading_problem", problem: result.problem, photo });
    else if (result.reading.paragraphs.length === 0) setStage({ name: "camera", retry: true });
    else setStage({ name: "result", paragraphs: result.reading.paragraphs });
  }

  if (stage.name === "camera_problem") {
    return (
      <Notice {...messages.problems[stage.problem]}>
        {/* A phone only asks for the camera again after the page is loaded again. */}
        <Button size="large" onClick={() => window.location.reload()}>
          {messages.problems.retry}
        </Button>
      </Notice>
    );
  }

  const covered = stage.name === "result" || stage.name === "reading_problem";
  return (
    <main>
      {/* It stays open under the text: some phones ask for the camera again each time it is opened. */}
      <div inert={covered} className={covered ? undefined : "deep-screen"}>
        <CameraView
          messages={messages}
          scanning={stage.name === "camera"}
          retry={stage.name === "camera" && stage.retry}
          onPhoto={(photo) => void translate(photo)}
          onProblem={(problem) => setStage({ name: "camera_problem", problem })}
        />
      </div>

      {stage.name === "result" && (
        <Result
          paragraphs={stage.paragraphs}
          messages={messages}
          onAnother={() => setStage({ name: "camera", retry: false })}
        />
      )}

      {stage.name === "reading_problem" && (
        <div className="fixed inset-0 overflow-y-auto">
          <Notice {...messages.problems[stage.problem]}>
            {stage.problem !== "wrong_link" && stage.problem !== "daily_limit" && (
              <Button size="large" onClick={() => void translate(stage.photo)}>
                {messages.problems.retry}
              </Button>
            )}
          </Notice>
        </div>
      )}
    </main>
  );
}

interface ResultProps {
  readonly paragraphs: readonly string[];
  readonly messages: ReadingMessages;
  readonly onAnother: () => void;
}

function Result({ paragraphs, messages, onAnother }: ResultProps) {
  const articleRef = useRef<HTMLElement>(null);
  useEffect(() => articleRef.current?.focus(), []);

  return (
    <div className="fixed inset-0 flex flex-col bg-background sideways:flex-row">
      <article
        ref={articleRef}
        tabIndex={0}
        aria-label={messages.result.label}
        className="min-h-0 flex-1 overflow-y-auto pt-safe pr-6 pl-safe outline-none"
      >
        <div className="mx-auto flex max-w-xl flex-col gap-6 py-8 text-[1.75rem] leading-[1.5]">
          {paragraphs.map((paragraph, index) => (
            <p key={index} className="text-pretty wrap-break-word hyphens-none">
              {paragraph}
            </p>
          ))}
        </div>
      </article>
      <div className="border-t-2 px-6 pt-4 pb-safe sideways:flex sideways:w-2/5 sideways:items-center sideways:border-t-0 sideways:border-l-2 sideways:pr-safe">
        <Button size="large" className="mx-auto max-w-xl" onClick={onAnother}>
          {messages.result.another}
        </Button>
      </div>
    </div>
  );
}
