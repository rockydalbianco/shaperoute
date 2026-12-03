import { File, Paths } from "expo-file-system";

import type { AccountOutcome } from "../../api/accounts";
import { isLocalDay, type LocalDay } from "../localDay";
import { type Meal, MEALS } from "../plan";
import {
  type FoodPhotoItem,
  type FoodPhotoReading,
  isFoodPhotoItem,
} from "./foodPhotoApi";
import { mealOfPhoto } from "./mealPhotos";

/**
 * The photo being read, on the phone (TASK-489 part M, ADR-0397 note 11):
 * a reading takes minutes, the server forgets a finished one ten minutes
 * later (one minute after it was first fetched), and it reads one photo an
 * account at a time. So the phone keeps the one reading it waits for, with
 * the meal it is for, and writes the list down the moment it comes: the
 * app can be left and opened again without asking the server twice.
 *
 * Kept as a file of the documents, like the rest of «Nutrition». The list
 * is what the model said, not yet food of the diary: it becomes portions
 * only when the user has checked it (matchFoods.ts).
 */

export const PHOTO_READING_FILE = "nutrition-photo-reading.json";

/**
 * - "waiting": sent, the server has not finished;
 * - "ready": the list is here, to be checked;
 * - "failed": the server could not read the photo;
 * - "lost": the server no longer has the reading, or too long has passed.
 */
export const PHOTO_READING_STATES = ["waiting", "ready", "failed", "lost"] as const;

export type PhotoReadingState = (typeof PHOTO_READING_STATES)[number];

export type PhotoReading = {
  /** The server's id of the reading. */
  id: string;
  /** The meal the list is for. */
  day: LocalDay;
  meal: Meal;
  /** The photo on the phone (mealPhotos.ts). */
  photo: string;
  /** When the photo was sent, in milliseconds. */
  sentAt: number;
  state: PhotoReadingState;
  /** What the model saw, only with "ready"; empty when it saw no food. */
  items: FoodPhotoItem[] | null;
};

/**
 * After this long with no end, the reading is lost. The longest a reading
 * can live on the server with the limits measured there: two photos ahead
 * and its own, each up to 300 s behind the routes, 60 s for memory and
 * 300 s of reading, then 1800 s kept, 63 minutes in all (docs/API.md,
 * «I freni»).
 */
export const PHOTO_READING_GIVE_UP_MS = 65 * 60_000;

/** The reading of a photo just taken in by the server. */
export function newPhotoReading(
  id: string,
  day: LocalDay,
  meal: Meal,
  photo: string,
  now: number,
): PhotoReading {
  return { id, day, meal, photo, sentAt: now, state: "waiting", items: null };
}

/**
 * `reading` after the server's `outcome` to GET /me/food-photo-readings/{id}
 * at `now`. A reading that is no longer waiting stays as it is: a list
 * written down is never replaced or lost to a later answer. An answer that
 * says nothing (no network, a server restarting, a session that ended)
 * keeps the phone waiting, up to PHOTO_READING_GIVE_UP_MS.
 */
export function withAnswer(
  reading: PhotoReading,
  outcome: AccountOutcome<FoodPhotoReading>,
  now: number,
): PhotoReading {
  if (reading.state !== "waiting") {
    return reading;
  }
  if (outcome.kind === "ok") {
    if (outcome.value.status === "done") {
      return { ...reading, state: "ready", items: outcome.value.items ?? [] };
    }
    if (outcome.value.status === "failed") {
      return { ...reading, state: "failed" };
    }
  } else if (outcome.kind === "api_error") {
    // 404: unknown, forgotten, or the API was restarted.
    if (outcome.code === "http_error") {
      return { ...reading, state: "lost" };
    }
    // The model was turned off: the readings went with it.
    if (outcome.code === "ai_unavailable") {
      return { ...reading, state: "failed" };
    }
  }
  return whileWaiting(reading, now);
}

/** `reading` at `now` with no answer: lost when it has waited too long. */
export function whileWaiting(reading: PhotoReading, now: number): PhotoReading {
  return reading.state === "waiting" && now - reading.sentAt > PHOTO_READING_GIVE_UP_MS
    ? { ...reading, state: "lost" }
    : reading;
}

/** What of `data` is a reading; null for anything else. */
export function photoReadingFrom(data: unknown): PhotoReading | null {
  if (typeof data !== "object" || data === null) {
    return null;
  }
  const { id, day, meal, photo, sentAt, state, items } = data as Record<
    string,
    unknown
  >;
  if (
    typeof id !== "string" ||
    id === "" ||
    !isLocalDay(day) ||
    !(MEALS as readonly unknown[]).includes(meal) ||
    typeof photo !== "string" ||
    mealOfPhoto(photo) === null ||
    typeof sentAt !== "number" ||
    !Number.isFinite(sentAt) ||
    !(PHOTO_READING_STATES as readonly unknown[]).includes(state)
  ) {
    return null;
  }
  const ready = state === "ready";
  if (ready && !Array.isArray(items)) {
    return null;
  }
  return {
    id,
    day,
    meal: meal as Meal,
    photo,
    sentAt,
    state: state as PhotoReadingState,
    items: ready ? (items as unknown[]).filter(isFoodPhotoItem) : null,
  };
}

/** The reading the phone waits for or has not yet checked; null with none. */
export function loadPhotoReading(): PhotoReading | null {
  try {
    const file = new File(Paths.document, PHOTO_READING_FILE);
    return file.exists
      ? photoReadingFrom(JSON.parse(file.textSync()) as unknown)
      : null;
  } catch {
    return null;
  }
}

/** Keeps `reading`, or forgets it for null (the list went to the diary, or
 * the user let it go). Whether the phone kept it. */
export function savePhotoReading(reading: PhotoReading | null): boolean {
  try {
    const file = new File(Paths.document, PHOTO_READING_FILE);
    if (reading === null) {
      if (file.exists) {
        file.delete();
      }
    } else {
      file.create({ overwrite: true });
      file.write(JSON.stringify(reading));
    }
    return true;
  } catch {
    return false;
  }
}
