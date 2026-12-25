"use client";

import { type RefObject, useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { createAutoCapture } from "@/lib/reading/auto-capture";
import {
  asksForCameraAgain,
  type CameraProblem,
  describeCameraError,
  givesNewImages,
  openCamera,
  sampleRegion,
  takePhoto,
} from "@/lib/reading/camera";
import { type Region, regionUnderFrame } from "@/lib/reading/frame";
import type { ReadingMessages } from "@/lib/reading/messages";
import { type Scene, scanForText, sceneOf } from "@/lib/reading/text-detector";

const SCAN_INTERVAL_MS = 180;
/** When the app has not taken the photo by itself by now, offer a button. */
const OFFER_BUTTON_MS = 6_000;

interface CameraViewProps {
  readonly messages: ReadingMessages;
  /** Looking for text. When false, the last image stays frozen on the screen. */
  readonly scanning: boolean;
  /** The last photo had no text that could be read. */
  readonly retry: boolean;
  readonly onPhoto: (photo: Blob) => void;
  readonly onProblem: (problem: CameraProblem) => void;
}

/**
 * Keeps the camera ready while the app is on the screen. In the background it
 * is closed, except on an iPhone: there iOS pauses it, and closing it would
 * make the iPhone ask for permission again.
 */
function useCamera(videoRef: RefObject<HTMLVideoElement | null>, onProblem: (problem: CameraProblem) => void) {
  const [ready, setReady] = useState(false);
  const reportProblem = useEffectEvent(onProblem);

  useEffect(() => {
    let stream: MediaStream | undefined;
    // Each start or stop makes the ones before it stale.
    let attempt = 0;

    function close() {
      attempt += 1;
      stream?.getTracks().forEach((track) => track.stop());
      stream = undefined;
      setReady(false);
    }

    async function open() {
      close();
      const current = attempt;
      try {
        const opened = await openCamera();
        if (current !== attempt) {
          opened.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = opened;
        // The system took the camera away, for example during a phone call.
        opened.getVideoTracks()[0]?.addEventListener("ended", onVisibilityChange);
        const video = videoRef.current;
        if (video === null) return;
        video.srcObject = opened;
        await video.play();
        if (current === attempt) setReady(true);
      } catch (error) {
        // `play()` is interrupted when the camera closes meanwhile: not a problem to show.
        if (current === attempt) reportProblem(describeCameraError(error));
      }
    }

    function pause() {
      attempt += 1;
      setReady(false);
    }

    async function goOn(video: HTMLVideoElement) {
      pause();
      const current = attempt;
      const works = await givesNewImages(video);
      if (current !== attempt) return;
      if (works) setReady(true);
      else void open();
    }

    function onVisibilityChange() {
      const video = videoRef.current;
      const stillOpen = stream?.getVideoTracks()[0]?.readyState === "live";
      if (document.visibilityState !== "visible") {
        if (stillOpen && asksForCameraAgain()) pause();
        else close();
      } else if (stillOpen && video !== null) void goOn(video);
      else void open();
    }

    onVisibilityChange();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      close();
    };
  }, [videoRef]);

  return ready;
}

export function CameraView({ messages, scanning, retry, onPhoto, onProblem }: CameraViewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const lastPhotoScene = useRef<Scene | undefined>(undefined);
  const capturing = useRef(false);

  const ready = useCamera(videoRef, onProblem);
  const [holding, setHolding] = useState(false);
  const [offerButton, setOfferButton] = useState(false);

  function regionInView(): Region | undefined {
    const video = videoRef.current;
    const frame = frameRef.current;
    if (video === null || frame === null || video.videoWidth === 0) return undefined;
    const box = video.getBoundingClientRect();
    const hole = frame.getBoundingClientRect();
    if (box.width === 0 || hole.width === 0) return undefined;
    return regionUnderFrame({ width: video.videoWidth, height: video.videoHeight }, box, {
      x: hole.x - box.x,
      y: hole.y - box.y,
      width: hole.width,
      height: hole.height,
    });
  }

  async function capture() {
    const video = videoRef.current;
    const region = regionInView();
    if (video === null || region === undefined || capturing.current) return;
    capturing.current = true;
    try {
      lastPhotoScene.current = sceneOf(sampleRegion(video, region));
      const photo = await takePhoto(video, region);
      video.pause();
      navigator.vibrate?.(60);
      onPhoto(photo);
    } finally {
      capturing.current = false;
    }
  }

  const scan = useEffectEvent((auto: ReturnType<typeof createAutoCapture>) => {
    const video = videoRef.current;
    const region = regionInView();
    if (video === null || region === undefined || capturing.current) return;
    const image = sampleRegion(video, region);
    const decision = auto.next({ found: scanForText(image).found, scene: sceneOf(image), now: performance.now() });
    setHolding(decision !== "searching");
    if (decision === "capture") void capture();
  });

  const resume = useEffectEvent(() => {
    void videoRef.current?.play().catch(() => undefined);
    return createAutoCapture(lastPhotoScene.current);
  });

  useEffect(() => {
    if (!scanning || !ready) return;
    const auto = resume();
    const scanTimer = setInterval(() => scan(auto), SCAN_INTERVAL_MS);
    const buttonTimer = setTimeout(() => setOfferButton(true), OFFER_BUTTON_MS);
    return () => {
      clearInterval(scanTimer);
      clearTimeout(buttonTimer);
      setHolding(false);
      setOfferButton(false);
    };
  }, [scanning, ready]);

  const { camera, translating, opening } = messages;
  const found = holding || !scanning;
  const instruction = !ready ? opening : holding ? camera.holding : retry ? camera.retry : camera.searching;

  return (
    <section className="fixed inset-0 flex bg-deep pt-[env(safe-area-inset-top)] text-white">
      {/* The top stays plain: iOS blurs whatever is under the clock. */}
      <div className="relative min-w-0 flex-1 overflow-hidden">
        <video
          ref={videoRef}
          aria-label={camera.label}
          autoPlay
          muted
          playsInline
          className="absolute inset-0 size-full object-cover"
        />
        {/* Leaves room for the panel at its tallest, so nothing moves when the button appears. */}
        <div className="absolute inset-x-0 top-0 bottom-75 flex items-center justify-center py-8 pr-6 pl-safe sideways:bottom-0">
          <div
            ref={frameRef}
            data-found={found}
            className="reading-frame relative aspect-[1/1.2] max-h-full w-full max-w-md rounded-3xl sideways:h-full"
          >
            <span aria-hidden className="reading-frame-corner -top-2 -left-2 rounded-tl-4xl border-t-8 border-l-8" />
            <span aria-hidden className="reading-frame-corner -top-2 -right-2 rounded-tr-4xl border-t-8 border-r-8" />
            <span aria-hidden className="reading-frame-corner -bottom-2 -left-2 rounded-bl-4xl border-b-8 border-l-8" />
            <span aria-hidden className="reading-frame-corner -right-2 -bottom-2 rounded-br-4xl border-r-8 border-b-8" />
          </div>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-4 bg-deep px-6 pt-5 pb-safe sideways:static sideways:w-2/5 sideways:justify-center sideways:pr-safe">
        <div role="status" className="mx-auto w-full max-w-xl text-center">
          {scanning ? (
            <p className="text-3xl leading-tight font-bold text-balance">{instruction}</p>
          ) : (
            <>
              <p className="text-3xl leading-tight font-bold">{translating.title}</p>
              <p className="mt-2 text-2xl leading-snug">{translating.description}</p>
            </>
          )}
        </div>
        {scanning && ready && (offerButton || retry) && (
          <div className="mx-auto w-full max-w-xl text-center">
            <Button
              size="large"
              variant="highlight"
              aria-describedby="read-now-hint"
              onClick={() => void capture()}
            >
              {camera.readNow}
            </Button>
            <p id="read-now-hint" className="mt-2 text-2xl leading-snug text-balance">
              {camera.readNowHint}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
