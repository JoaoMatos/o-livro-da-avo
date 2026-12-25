export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Region extends Size {
  readonly x: number;
  readonly y: number;
}

/** A little more than the frame shows, so words at its edges are not cut. */
const MARGIN = 0.04;

/**
 * The part of the camera image that is under the frame on the screen. The
 * video fills its box and is cropped evenly (`object-fit: cover`).
 */
export function regionUnderFrame(video: Size, box: Size, frame: Region): Region {
  const scale = Math.max(box.width / video.width, box.height / video.height);
  const hiddenX = (video.width * scale - box.width) / 2;
  const hiddenY = (video.height * scale - box.height) / 2;

  const left = (frame.x - frame.width * MARGIN + hiddenX) / scale;
  const top = (frame.y - frame.height * MARGIN + hiddenY) / scale;
  const right = (frame.x + frame.width * (1 + MARGIN) + hiddenX) / scale;
  const bottom = (frame.y + frame.height * (1 + MARGIN) + hiddenY) / scale;

  const x = Math.max(0, Math.round(left));
  const y = Math.max(0, Math.round(top));
  return {
    x,
    y,
    width: Math.min(video.width, Math.round(right)) - x,
    height: Math.min(video.height, Math.round(bottom)) - y,
  };
}

/** Scale down to fit `longest`, never up. */
export function fitWithin(size: Size, longest: number): Size {
  const scale = Math.min(1, longest / Math.max(size.width, size.height));
  return { width: Math.round(size.width * scale), height: Math.round(size.height * scale) };
}
