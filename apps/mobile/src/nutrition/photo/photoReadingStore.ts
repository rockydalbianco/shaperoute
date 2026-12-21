import { useSyncExternalStore } from "react";
import { AppState, type NativeEventSubscription } from "react-native";

import { loadSession } from "../../account/sessionStore";
import { apiUrl } from "../../api/apiUrl";
import type { LocalDay } from "../localDay";
import type { Meal } from "../plan";
import {
  fetchFoodPhotoReading,
  FOOD_PHOTO_POLL_MS,
  type FoodPhotoRefusal,
  refusalOf,
  sendFoodPhoto,
} from "./foodPhotoApi";
import { keepMealPhoto, mealPhotoName, removeMealPhoto } from "./mealPhotos";
import {
  loadPhotoReading,
  newPhotoReading,
  type PhotoReading,
  savePhotoReading,
  whileWaiting,
  withAnswer,
} from "./photoReadings";
import type { FoodPhoto } from "./pickFoodPhoto";

/**
 * The photo being read, for the pages (TASK-489 part M, ADR-0397 note 11;
 * the user's choice of 2026-12-03 on the wait: the sheet closes, the meal
 * shows a line, MuW can be used meanwhile). One reading at a time, as the
 * server reads one photo an account at a time.
 *
 * The server is asked every FOOD_PHOTO_POLL_MS while the app is open, from
 * the moment a photo is sent or a page that shows the reading is looked
 * at, whichever page the user is on after that. A closed app asks nothing:
 * the notification that the list is ready is another step (M3c). Behind
 * another app it asks nothing either, also on Android where the timers go on
 * (TASK-557 part B): back in front it asks at once, then as before.
 */

/** Where to ask and as whom; the tests give their own. */
export type PhotoDoor = {
  baseUrl?: string | null;
  token?: string | null;
  fetchFn?: typeof fetch;
  key?: string | null;
  now?: () => number;
};

let loaded = false;
let reading: PhotoReading | null = null;
let asking = false;
let timer: ReturnType<typeof setInterval> | null = null;
let inFront = true;
let frontWatch: NativeEventSubscription | null = null;
const listeners = new Set<() => void>();

function current(): PhotoReading | null {
  if (!loaded) {
    reading = loadPhotoReading();
    loaded = true;
  }
  return reading;
}

function put(next: PhotoReading | null): void {
  if (loaded && next === reading) {
    return;
  }
  reading = next;
  loaded = true;
  savePhotoReading(next);
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function stop(): void {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
  frontWatch?.remove();
  frontWatch = null;
  inFront = true;
}

function placeOf(door: PhotoDoor): { baseUrl: string | null; token: string | null } {
  return {
    baseUrl: door.baseUrl === undefined ? apiUrl() : door.baseUrl,
    token: door.token === undefined ? (loadSession()?.token ?? null) : door.token,
  };
}

function askOptions(door: PhotoDoor): { fetchFn?: typeof fetch; key?: string | null } {
  return {
    ...(door.fetchFn === undefined ? {} : { fetchFn: door.fetchFn }),
    ...(door.key === undefined ? {} : { key: door.key }),
  };
}

/** The reading the phone waits for or has not yet checked; null with none. */
export function photoReading(): PhotoReading | null {
  return current();
}

/** The same, for a page: it is drawn again when the reading changes. */
export function usePhotoReading(): PhotoReading | null {
  return useSyncExternalStore(subscribe, current, current);
}

/** Whether a session is kept on this phone: without one no photo is sent. */
export function canSendPhotos(): boolean {
  return loadSession() !== null;
}

/**
 * Sends `photo` for `meal` of `day`. With the server's yes the phone keeps
 * the photo beside the meal and the reading to wait for, and starts
 * asking; the answer is then null. Otherwise why not, and nothing is kept.
 */
export async function sendMealPhoto(
  day: LocalDay,
  meal: Meal,
  photo: FoodPhoto,
  door: PhotoDoor = {},
): Promise<FoodPhotoRefusal | null> {
  const { baseUrl, token } = placeOf(door);
  if (baseUrl === null || token === null) {
    return "unavailable";
  }
  const outcome = await sendFoodPhoto(baseUrl, token, photo.base64, askOptions(door));
  if (outcome.kind !== "ok") {
    return refusalOf(outcome) ?? "unavailable";
  }
  const at = (door.now ?? Date.now)();
  const name = mealPhotoName(day, meal, at);
  // A full phone keeps no photo: the list comes all the same.
  keepMealPhoto(name, photo.base64);
  const before = current();
  if (before !== null) {
    removeMealPhoto(before.photo);
  }
  put(newPhotoReading(outcome.value.id, day, meal, name, at));
  watchPhotoReading(door);
  return null;
}

/** Asks the server once how the reading is, and writes down what it says. */
export async function askPhotoReading(door: PhotoDoor = {}): Promise<void> {
  const asked = current();
  if (asked === null || asked.state !== "waiting" || asking) {
    return;
  }
  const now = door.now ?? Date.now;
  const { baseUrl, token } = placeOf(door);
  if (baseUrl === null || token === null) {
    // Logged out meanwhile: nobody to ask as, until it has waited too long.
    put(whileWaiting(asked, now()));
  } else {
    asking = true;
    try {
      const outcome = await fetchFoodPhotoReading(
        baseUrl,
        token,
        asked.id,
        askOptions(door),
      );
      // Let go or sent again while the answer was on its way: not this one's.
      if (current() === asked) {
        put(withAnswer(asked, outcome, now()));
      }
    } finally {
      asking = false;
    }
  }
  if (current()?.state !== "waiting") {
    stop();
  }
}

/** Keeps asking while the reading waits; once is enough, a second call
 * changes nothing. */
export function watchPhotoReading(door: PhotoDoor = {}): void {
  if (timer !== null || current()?.state !== "waiting") {
    return;
  }
  inFront = true;
  timer = setInterval(() => {
    if (inFront) {
      void askPhotoReading(door);
    }
  }, FOOD_PHOTO_POLL_MS);
  frontWatch = AppState.addEventListener("change", (next) => {
    const was = inFront;
    inFront = next === "active";
    if (inFront && !was) {
      void askPhotoReading(door);
    }
  });
  void askPhotoReading(door);
}

/**
 * Lets the reading go: its list went to the diary (`keepPhoto`, the photo
 * stays beside the meal) or the user gave it up (the photo goes too).
 */
export function dropPhotoReading(keepPhoto: boolean): void {
  const was = current();
  if (was === null) {
    return;
  }
  if (!keepPhoto) {
    removeMealPhoto(was.photo);
  }
  stop();
  put(null);
}

/** Forgets what was read, so that the next look reads the phone again: for
 * the tests, which each start from their own files. */
export function forgetPhotoReading(): void {
  stop();
  loaded = false;
  reading = null;
  asking = false;
  for (const listener of listeners) {
    listener();
  }
}
