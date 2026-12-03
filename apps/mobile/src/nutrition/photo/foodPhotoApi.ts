import { type AccountOutcome, ask } from "../../api/accounts";

/**
 * The photos of food on the API (TASK-489 part M, ADR-0397 notes 10 and
 * 11; docs/API.md «Le foto del cibo»): the photo goes with
 * POST /me/food-photo-readings, which answers at once with an id, and
 * GET /me/food-photo-readings/{id} is asked again until the model has read
 * it: a reading takes minutes. The body is
 * packages/shared-types/fixtures/food-photo-reading.json.
 *
 * The answer holds foods and grams only. Calories are never the model's:
 * the app counts them from its own table (matchFoods.ts).
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

export const FOOD_PHOTO_STATUSES = ["queued", "reading", "done", "failed"] as const;

export type FoodPhotoStatus = (typeof FOOD_PHOTO_STATUSES)[number];

/** A food the model saw: a few plain English words and a guess of grams. */
export type FoodPhotoItem = { name: string; grams: number };

export type FoodPhotoReading = {
  id: string;
  status: FoodPhotoStatus;
  /** The list, only with "done"; empty when the photo shows no food. */
  items: FoodPhotoItem[] | null;
};

/** What the API takes and gives, as it checks them itself. */
export const FOOD_PHOTO_LIMITS = {
  /** The long side of the photo, in pixels. */
  side: 1024,
  /** The JPEG, before base64. */
  bytes: 1_000_000,
  items: 8,
  nameLength: 40,
  grams: { min: 1, max: 1500 },
} as const;

/** How often the app asks for a reading while it waits. */
export const FOOD_PHOTO_POLL_MS = 5000;

/**
 * A 429 with at most this many seconds to wait is «your last photo is
 * still being read» (the API says 30); a longer one is the day's limit,
 * which lasts until midnight UTC. The code is the same for both.
 */
const OWN_READING_MAX_RETRY_S = 60;

export function isFoodPhotoItem(body: unknown): body is FoodPhotoItem {
  if (typeof body !== "object" || body === null) {
    return false;
  }
  const { name, grams } = body as Record<string, unknown>;
  return (
    typeof name === "string" &&
    name.trim() !== "" &&
    name.length <= FOOD_PHOTO_LIMITS.nameLength &&
    typeof grams === "number" &&
    Number.isInteger(grams) &&
    grams >= FOOD_PHOTO_LIMITS.grams.min &&
    grams <= FOOD_PHOTO_LIMITS.grams.max
  );
}

/** A reading as the API says it: a list with "done" and only then, of at
 * most FOOD_PHOTO_LIMITS.items foods. */
export function isFoodPhotoReading(body: unknown): body is FoodPhotoReading {
  if (typeof body !== "object" || body === null) {
    return false;
  }
  const { id, status, items } = body as Record<string, unknown>;
  if (
    typeof id !== "string" ||
    id === "" ||
    !(FOOD_PHOTO_STATUSES as readonly unknown[]).includes(status)
  ) {
    return false;
  }
  if (status !== "done") {
    return items === null || items === undefined;
  }
  return (
    Array.isArray(items) &&
    items.length <= FOOD_PHOTO_LIMITS.items &&
    items.every(isFoodPhotoItem)
  );
}

function isAccepted(body: unknown, status: number): body is FoodPhotoReading {
  return status === 202 && isFoodPhotoReading(body);
}

function isReading(body: unknown, status: number): body is FoodPhotoReading {
  return status === 200 && isFoodPhotoReading(body);
}

/**
 * POST /me/food-photo-readings: `base64` is the JPEG as pickFoodPhoto.ts
 * made it. The answer is the reading, still "queued".
 */
export function sendFoodPhoto(
  baseUrl: string,
  token: string,
  base64: string,
  options: Options = {},
): Promise<AccountOutcome<FoodPhotoReading>> {
  return ask(
    baseUrl,
    "/me/food-photo-readings",
    { method: "POST", token, body: { image: base64 } },
    isAccepted,
    options,
  );
}

/** GET /me/food-photo-readings/{id}: the reading as it is now. */
export function fetchFoodPhotoReading(
  baseUrl: string,
  token: string,
  id: string,
  options: Options = {},
): Promise<AccountOutcome<FoodPhotoReading>> {
  return ask(
    baseUrl,
    `/me/food-photo-readings/${encodeURIComponent(id)}`,
    { method: "GET", token },
    isReading,
    options,
  );
}

/**
 * Why a photo was not taken in:
 * - "day_limit": the account's photos of the day are used up;
 * - "own_reading": its last photo is still being read;
 * - "unavailable": the server cannot now (off, busy, its own day's limit),
 *   it cannot be reached, or it gave an answer that does not read.
 */
export type FoodPhotoRefusal = "day_limit" | "own_reading" | "unavailable";

/** Why `outcome` of sendFoodPhoto is no reading; null when it is one. */
export function refusalOf(
  outcome: AccountOutcome<FoodPhotoReading>,
): FoodPhotoRefusal | null {
  if (outcome.kind === "ok") {
    return null;
  }
  if (outcome.kind === "api_error" && outcome.code === "too_many_requests") {
    return outcome.retryAfterS !== null &&
      outcome.retryAfterS <= OWN_READING_MAX_RETRY_S
      ? "own_reading"
      : "day_limit";
  }
  return "unavailable";
}
