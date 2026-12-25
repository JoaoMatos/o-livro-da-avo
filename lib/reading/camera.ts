import { fitWithin, type Region } from "./frame";
import { type GreyImage, SCAN_WIDTH, scanForText, toGrey } from "./text-detector";

// Browser only.

const PHOTO_LONGEST_SIDE = 1_600;
const PHOTO_QUALITY = 0.85;
const BURST = 4;
const BURST_INTERVAL_MS = 70;
const NEW_IMAGE_MS = 2_000;

export type CameraProblem = "denied" | "missing";

export async function openCamera(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: "environment" }, width: { ideal: 2560 }, height: { ideal: 1440 } },
  });
}

/**
 * An iPhone does not remember the permission: it asks again when the camera is
 * opened more than a minute after it was closed. Other phones remember it.
 * Only iPhones and iPads have `navigator.standalone`.
 */
export function asksForCameraAgain(): boolean {
  return "standalone" in navigator;
}

/** Whether a camera that was in the background is giving images again. */
export function givesNewImages(video: HTMLVideoElement): Promise<boolean> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(false), NEW_IMAGE_MS);
    // The first image can still be the old one.
    video.requestVideoFrameCallback(() => video.requestVideoFrameCallback(() => resolve(true)));
    video.play().catch(() => undefined);
  });
}

export function describeCameraError(error: unknown): CameraProblem {
  return error instanceof DOMException && error.name === "NotAllowedError" ? "denied" : "missing";
}

function draw(canvas: HTMLCanvasElement, video: HTMLVideoElement, region: Region, width: number, height: number) {
  // Setting the size clears a canvas, so only when it changes.
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (context === null) throw new Error("Canvas is not available");
  context.drawImage(video, region.x, region.y, region.width, region.height, 0, 0, width, height);
  return context;
}

// One canvas for every sample: iPhones limit the memory all canvases share.
let scanCanvas: HTMLCanvasElement | undefined;

/** The region as a small grey image, for the text detector. */
export function sampleRegion(video: HTMLVideoElement, region: Region): GreyImage {
  const height = Math.max(1, Math.round((region.height * SCAN_WIDTH) / region.width));
  scanCanvas ??= document.createElement("canvas");
  const context = draw(scanCanvas, video, region, SCAN_WIDTH, height);
  return toGrey(context.getImageData(0, 0, SCAN_WIDTH, height).data, SCAN_WIDTH, height);
}

/** Take a few photos in a row and keep the sharpest, for hands that shake. */
export async function takePhoto(video: HTMLVideoElement, region: Region): Promise<Blob> {
  const { width, height } = fitWithin(region, PHOTO_LONGEST_SIDE);
  const canvas = document.createElement("canvas");
  let sharpest = -1;
  for (let shot = 0; shot < BURST; shot += 1) {
    if (shot > 0) await new Promise((resolve) => setTimeout(resolve, BURST_INTERVAL_MS));
    const { sharpness } = scanForText(sampleRegion(video, region));
    if (sharpness > sharpest) {
      sharpest = sharpness;
      draw(canvas, video, region, width, height);
    }
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob === null ? reject(new Error("The photo could not be encoded")) : resolve(blob)),
      "image/jpeg",
      PHOTO_QUALITY,
    );
  });
}
