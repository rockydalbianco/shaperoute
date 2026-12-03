import type { DrawingPhoto } from "@shaperoute/shared-types";
import type { RefObject } from "react";
import type { View } from "react-native";

import type { DrawingChoice } from "../api/drawings";
import type { ChoiceShown, Chosen, PhotoShown } from "../social/drawingsDoor";
import { type FeedDoor, postPictureToFeed } from "./postToFeed";

// «Post to Feed» in the share editor (TASK-546 part B, ADR-0431): the
// editor's picture becomes a photo of the run's post, the first; it goes
// to the API only while others see the run.

jest.mock("react-native-view-shot", () => ({ captureRef: jest.fn() }));

const VIEW = { current: {} } as unknown as RefObject<View | null>;
const KEY = "run-1";

function choice(visibility: DrawingChoice["visibility"]): DrawingChoice {
  return { title: "Heart", description: null, visibility } as unknown as DrawingChoice;
}

function known(
  visibility: DrawingChoice["visibility"],
  order: string[] | null = null,
): ChoiceShown {
  return {
    kind: "known",
    choice: choice(visibility),
    waiting: false,
    photos: [],
    order,
  };
}

/** A door with `places` taken by photos of the phone. */
function door(
  answer: ChoiceShown | null,
  places: number[] = [],
  chosen?: Chosen | null,
) {
  const calls: string[] = [];
  const value: FeedDoor = {
    choiceOf: jest.fn(async () => answer),
    photosOf: jest.fn((_key: string, _api: readonly DrawingPhoto[]) =>
      places.map((n) => ({ n }) as unknown as PhotoShown),
    ),
    keepPhotoOf: jest.fn((_key: string, n: number, base64: string) => {
      calls.push(`photo ${n} ${base64}`);
      return true;
    }),
    orderOf: jest.fn((_key: string, fromApi: readonly string[] | null) => fromApi),
    keepOrderOf: jest.fn((_key: string, order: readonly string[]) => {
      calls.push(`order ${order.join(",")}`);
      return true;
    }),
    choose: jest.fn(async (_key: string, sent: DrawingChoice) => {
      calls.push(`choose ${sent.visibility}`);
      return chosen === undefined
        ? ({ kind: "saved", drawing: {} } as unknown as Chosen)
        : chosen;
    }),
  };
  return { value, calls };
}

const capture = jest.fn(async () => "JPEG");

beforeEach(() => {
  capture.mockClear();
});

test("on a run others see, the picture is kept first in the post and sent at once", async () => {
  const { value, calls } = door(known("everyone"), [1, 2]);
  const outcome = await postPictureToFeed(VIEW, KEY, value, capture);
  expect(outcome).toEqual({
    kind: "added",
    seen: true,
    waiting: false,
    visibility: "everyone",
  });
  // The first free place; then first in the order, the map and the other
  // photos after it; then the post as it was, which sends the photos.
  expect(calls).toEqual([
    "photo 3 JPEG",
    "order photo:3,drawing,photo:1,photo:2",
    "choose everyone",
  ]);
});

test("a post already ordered keeps its order after the new photo", async () => {
  const { value, calls } = door(
    known("followers", ["photo:2", "drawing", "photo:1"]),
    [1, 2],
  );
  await postPictureToFeed(VIEW, KEY, value, capture);
  expect(calls[1]).toBe("order photo:3,photo:2,drawing,photo:1");
});

test("on a run only its owner sees, the picture stays on the phone: nothing is sent", async () => {
  const { value, calls } = door(known("only_me"));
  const outcome = await postPictureToFeed(VIEW, KEY, value, capture);
  expect(outcome).toEqual({
    kind: "added",
    seen: false,
    waiting: false,
    visibility: "only_me",
  });
  expect(calls).toEqual(["photo 1 JPEG", "order photo:1,drawing"]);
  expect(value.choose).not.toHaveBeenCalled();
});

test("without a network the photo waits on the phone, and the outcome says so", async () => {
  const { value } = door(known("everyone"), [], { kind: "waiting" });
  expect(await postPictureToFeed(VIEW, KEY, value, capture)).toMatchObject({
    kind: "added",
    seen: true,
    waiting: true,
  });
});

test("a post with nine photos takes no more: no picture is made", async () => {
  const { value, calls } = door(known("everyone"), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  expect(await postPictureToFeed(VIEW, KEY, value, capture)).toEqual({ kind: "full" });
  expect(capture).not.toHaveBeenCalled();
  expect(calls).toEqual([]);
});

test("what cannot be done says so: nobody signed in, the API's refusal, the picture, the phone", async () => {
  const failed = { kind: "failed", problem: null };
  expect(await postPictureToFeed(VIEW, KEY, door(null).value, capture)).toEqual(failed);
  expect(
    await postPictureToFeed(VIEW, KEY, door({ kind: "off" }).value, capture),
  ).toEqual(failed);
  expect(
    await postPictureToFeed(
      VIEW,
      KEY,
      door({ kind: "failed", problem: "Session ended." }).value,
      capture,
    ),
  ).toEqual({ kind: "failed", problem: "Session ended." });

  // The picture not made.
  const broken = jest.fn(async () => {
    throw new Error("no picture");
  });
  const one = door(known("everyone"));
  expect(await postPictureToFeed(VIEW, KEY, one.value, broken)).toEqual(failed);
  expect(one.calls).toEqual([]);

  // The phone refused the photo: nothing ordered, nothing sent.
  const full = door(known("everyone"));
  full.value.keepPhotoOf = jest.fn(() => false);
  expect(await postPictureToFeed(VIEW, KEY, full.value, capture)).toEqual(failed);
  expect(full.calls).toEqual([]);

  // The API refused the post: its words.
  const refused = door(known("everyone"), [], {
    kind: "failed",
    problem: "Try later.",
  });
  expect(await postPictureToFeed(VIEW, KEY, refused.value, capture)).toEqual({
    kind: "failed",
    problem: "Try later.",
  });

  // No view to take the picture of.
  const none = { current: null } as RefObject<View | null>;
  expect(
    await postPictureToFeed(none, KEY, door(known("everyone")).value, capture),
  ).toEqual(failed);
});
