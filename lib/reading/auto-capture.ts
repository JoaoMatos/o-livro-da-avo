import { type Scene, sceneDistance } from "./text-detector";

/** Text must stay in view this long, with the phone fairly still. */
const HOLD_MS = 700;
/** Hands that shake must not stop the app: after this long, take the photo anyway. */
const SHAKY_HOLD_MS = 2_200;
/** One blurred image in the middle does not start the wait again. */
const LOST_MS = 500;
/** Scene distances measured on book pages: moving 4% of the frame is about 2, moving 20% about 7. */
const STILL_DISTANCE = 2.5;
const NEW_SCENE_DISTANCE = 6;

export interface Sample {
  readonly found: boolean;
  readonly scene: Scene;
  /** Milliseconds, from any fixed starting point. */
  readonly now: number;
}

export type Decision = "searching" | "holding" | "capture";

export interface AutoCapture {
  next(sample: Sample): Decision;
}

/**
 * Decides when to take the photo by itself. `alreadySeen` is the scene of
 * the last photo: it is not taken again until the phone points at something
 * else, so a page is never translated twice in a row by accident, and a
 * photo without text is not sent over and over.
 */
export function createAutoCapture(alreadySeen: Scene | undefined): AutoCapture {
  let seen = alreadySeen;
  let previous: Scene | undefined;
  let foundSince: number | undefined;
  let stillSince: number | undefined;
  let lastFound = 0;

  return {
    next({ found, scene, now }) {
      if (seen !== undefined && sceneDistance(seen, scene) > NEW_SCENE_DISTANCE) seen = undefined;

      const still = previous !== undefined && sceneDistance(previous, scene) <= STILL_DISTANCE;
      previous = scene;

      if (seen !== undefined) return "searching";
      if (!found) {
        if (foundSince !== undefined && now - lastFound <= LOST_MS) return "holding";
        foundSince = undefined;
        stillSince = undefined;
        return "searching";
      }

      lastFound = now;
      foundSince ??= now;
      stillSince = still ? (stillSince ?? now) : undefined;
      const steady = stillSince !== undefined && now - stillSince >= HOLD_MS;
      return steady || now - foundSince >= SHAKY_HOLD_MS ? "capture" : "holding";
    },
  };
}
