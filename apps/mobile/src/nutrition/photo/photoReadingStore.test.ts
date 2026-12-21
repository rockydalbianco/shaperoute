import readingExample from "@shaperoute/shared-types/fixtures/food-photo-reading.json";
import { AppState, type AppStateStatus } from "react-native";

import { answers, apiError } from "../../account/testing";
import { FOOD_PHOTO_POLL_MS } from "./foodPhotoApi";
import { mealPhotoUri } from "./mealPhotos";
import type { MemoryDisk } from "./memoryDisk";
import {
  askPhotoReading,
  dropPhotoReading,
  forgetPhotoReading,
  type PhotoDoor,
  photoReading,
  sendMealPhoto,
  watchPhotoReading,
} from "./photoReadingStore";
import {
  loadPhotoReading,
  newPhotoReading,
  PHOTO_READING_GIVE_UP_MS,
  savePhotoReading,
} from "./photoReadings";
import type { FoodPhoto } from "./pickFoodPhoto";

// The photo being read, for the pages (TASK-489 part M): sent once, asked
// for while it waits, written down the moment its list comes.

jest.mock("expo-file-system", () => jest.requireActual("./memoryDisk").memoryDisk());

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

afterEach(() => {
  forgetPhotoReading();
  disk.files.clear();
  disk.state.failing = false;
  jest.useRealTimers();
});

const SENT = 1_764_760_000_000;
const NAME = "nutrition-photo-2026-12-03-lunch-1764760000000.jpg";
const PHOTO: FoodPhoto = {
  uri: "file:///tmp/a.jpg",
  base64: "QUJD",
  width: 4,
  height: 3,
};
const QUEUED = { id: readingExample.id, status: "queued", items: null };

function door(fetchFn: jest.Mock, now = SENT): PhotoDoor {
  return {
    baseUrl: "http://api",
    token: "the-token",
    fetchFn,
    key: null,
    now: () => now,
  };
}

test("a photo the server takes is kept beside its meal, with the reading to wait for", async () => {
  jest.useFakeTimers();
  const fetchFn: jest.Mock = answers(
    { status: 202, body: QUEUED },
    { status: 200, body: QUEUED },
  );
  expect(await sendMealPhoto("2026-12-03", "lunch", PHOTO, door(fetchFn))).toBeNull();
  expect(photoReading()).toEqual(
    newPhotoReading(readingExample.id, "2026-12-03", "lunch", NAME, SENT),
  );
  expect(loadPhotoReading()).toEqual(photoReading());
  expect(mealPhotoUri(NAME)).not.toBeNull();
  expect(JSON.parse(fetchFn.mock.calls[0][1].body)).toEqual({ image: "QUJD" });
});

test.each([
  [{ status: 429, body: apiError("too_many_requests") }, "day_limit"],
  [
    {
      status: 429,
      body: apiError("too_many_requests"),
      headers: { "Retry-After": "30" },
    },
    "own_reading",
  ],
  [{ status: 503, body: apiError("ai_unavailable") }, "unavailable"],
  [new Error("Network request failed"), "unavailable"],
])(
  "a photo the server does not take leaves nothing on the phone",
  async (answer, why) => {
    expect(
      await sendMealPhoto("2026-12-03", "lunch", PHOTO, door(answers(answer))),
    ).toBe(why);
    expect(photoReading()).toBeNull();
    expect(disk.files.size).toBe(0);
  },
);

test("without a session, or an address, nothing is sent", async () => {
  const fetchFn: jest.Mock = answers();
  expect(
    await sendMealPhoto("2026-12-03", "lunch", PHOTO, {
      ...door(fetchFn),
      token: null,
    }),
  ).toBe("unavailable");
  expect(
    await sendMealPhoto("2026-12-03", "lunch", PHOTO, {
      ...door(fetchFn),
      baseUrl: null,
    }),
  ).toBe("unavailable");
  expect(fetchFn).not.toHaveBeenCalled();
});

test("the list is written down when the server has it, and asking stops", async () => {
  savePhotoReading(
    newPhotoReading(readingExample.id, "2026-12-03", "lunch", NAME, SENT),
  );
  const fetchFn: jest.Mock = answers(
    { status: 200, body: { ...QUEUED, status: "reading" } },
    { status: 200, body: readingExample },
  );
  await askPhotoReading(door(fetchFn));
  expect(photoReading()).toMatchObject({ state: "waiting" });
  await askPhotoReading(door(fetchFn));
  expect(photoReading()).toMatchObject({ state: "ready", items: readingExample.items });
  expect(loadPhotoReading()).toMatchObject({ state: "ready" });
  // No longer waiting: the server is left alone.
  await askPhotoReading(door(fetchFn));
  expect(fetchFn).toHaveBeenCalledTimes(2);
});

test("a reading the server forgot is lost; logged out, it waits and then is lost", async () => {
  const waiting = newPhotoReading(readingExample.id, "2026-12-03", "lunch", NAME, SENT);
  savePhotoReading(waiting);
  await askPhotoReading(door(answers({ status: 404, body: apiError("http_error") })));
  expect(photoReading()).toMatchObject({ state: "lost" });

  forgetPhotoReading();
  savePhotoReading(waiting);
  const fetchFn: jest.Mock = answers();
  await askPhotoReading({ ...door(fetchFn, SENT + 60_000), token: null });
  expect(photoReading()).toMatchObject({ state: "waiting" });
  await askPhotoReading({
    ...door(fetchFn, SENT + PHOTO_READING_GIVE_UP_MS + 1),
    token: null,
  });
  expect(photoReading()).toMatchObject({ state: "lost" });
  expect(fetchFn).not.toHaveBeenCalled();
});

test("while the reading waits the server is asked every few seconds, by one clock", async () => {
  jest.useFakeTimers();
  savePhotoReading(
    newPhotoReading(readingExample.id, "2026-12-03", "lunch", NAME, SENT),
  );
  const fetchFn: jest.Mock = answers(
    { status: 200, body: QUEUED },
    { status: 200, body: QUEUED },
    { status: 200, body: readingExample },
  );
  watchPhotoReading(door(fetchFn));
  watchPhotoReading(door(fetchFn));
  await jest.advanceTimersByTimeAsync(0);
  expect(fetchFn).toHaveBeenCalledTimes(1);
  await jest.advanceTimersByTimeAsync(FOOD_PHOTO_POLL_MS);
  expect(fetchFn).toHaveBeenCalledTimes(2);
  await jest.advanceTimersByTimeAsync(FOOD_PHOTO_POLL_MS);
  expect(photoReading()).toMatchObject({ state: "ready" });
  await jest.advanceTimersByTimeAsync(FOOD_PHOTO_POLL_MS * 3);
  expect(fetchFn).toHaveBeenCalledTimes(3);
});

test("behind another app the server is not asked; back in front, at once", async () => {
  // TASK-557 part B: on Android the timers go on behind another app.
  jest.useFakeTimers();
  let listeners: ((next: AppStateStatus) => void)[] = [];
  const spy = jest
    .spyOn(AppState, "addEventListener")
    .mockImplementation((_type, listener) => {
      listeners.push(listener as (next: AppStateStatus) => void);
      return {
        remove: () => {
          listeners = listeners.filter((other) => other !== listener);
        },
      } as ReturnType<typeof AppState.addEventListener>;
    });
  const goTo = (next: AppStateStatus) =>
    listeners.forEach((listener) => listener(next));
  savePhotoReading(
    newPhotoReading(readingExample.id, "2026-12-03", "lunch", NAME, SENT),
  );
  const fetchFn: jest.Mock = answers(
    { status: 200, body: QUEUED },
    { status: 200, body: QUEUED },
    { status: 200, body: readingExample },
  );
  watchPhotoReading(door(fetchFn));
  await jest.advanceTimersByTimeAsync(0);
  expect(fetchFn).toHaveBeenCalledTimes(1);
  goTo("background");
  await jest.advanceTimersByTimeAsync(FOOD_PHOTO_POLL_MS * 4);
  expect(fetchFn).toHaveBeenCalledTimes(1);
  goTo("active");
  await jest.advanceTimersByTimeAsync(0);
  expect(fetchFn).toHaveBeenCalledTimes(2);
  await jest.advanceTimersByTimeAsync(FOOD_PHOTO_POLL_MS);
  expect(fetchFn).toHaveBeenCalledTimes(3);
  expect(photoReading()).toMatchObject({ state: "ready" });
  // Read, it stops listening too.
  expect(listeners).toHaveLength(0);
  spy.mockRestore();
});

test("a reading given up takes its photo with it; one that went to the diary leaves it", async () => {
  jest.useFakeTimers();
  const fetchFn: jest.Mock = answers(
    { status: 202, body: QUEUED },
    { status: 200, body: QUEUED },
    { status: 202, body: QUEUED },
    { status: 200, body: QUEUED },
  );
  await sendMealPhoto("2026-12-03", "lunch", PHOTO, door(fetchFn));
  dropPhotoReading(false);
  expect(photoReading()).toBeNull();
  expect(loadPhotoReading()).toBeNull();
  expect(mealPhotoUri(NAME)).toBeNull();

  await sendMealPhoto("2026-12-03", "lunch", PHOTO, door(fetchFn));
  dropPhotoReading(true);
  expect(photoReading()).toBeNull();
  expect(mealPhotoUri(NAME)).not.toBeNull();
});
