import drawings from "@shaperoute/shared-types/fixtures/drawings.json";
import myPost from "@shaperoute/shared-types/fixtures/my-routine-post.json";
import publicProfile from "@shaperoute/shared-types/fixtures/public-profile.json";
import type { Drawing, DrawingsPage } from "@shaperoute/shared-types";
import { render, screen } from "@testing-library/react-native";

import type { AccountOutcome } from "../api/accounts";
import { forgetFeedMaps } from "../feed/FeedMaps";
import { DrawingsContext, type DrawingsDoor } from "./drawingsDoor";
import { DrawingsGrid } from "./DrawingsGrid";

// A stretching routine posted in the grid of a profile (TASK-466 part EB):
// until part EC gives it a cell of its own it is left out, never shown as
// an empty line; the others stay.

const [HEART] = drawings.drawings as Drawing[];
const ID = publicProfile.public_id;

/** A routine posted as GET /users/{id}/drawings answers it. */
function routinePost(): Drawing {
  return {
    ...structuredClone(HEART),
    id: myPost.id,
    title: null,
    description: myPost.description,
    distance_m: 0,
    duration_s: 0,
    track_preview: [],
    photos: [],
    source: "routine",
    plan: null,
    routine: structuredClone(myPost.routine),
  } as unknown as Drawing;
}

function door(list: Drawing[]) {
  const answer: AccountOutcome<DrawingsPage> = {
    kind: "ok",
    value: { drawings: list, next: null, total: list.length },
  };
  const value: DrawingsDoor = {
    publicKeys: new Set(),
    refreshMine: () => {},
    choiceOf: async () => null,
    choose: async () => null,
    photosOf: () => [],
    keepPhotoOf: () => false,
    removePhotoOf: () => {},
    orderOf: () => null,
    keepOrderOf: () => false,
    photoSource: () => null,
    pageOf: jest.fn(async () => answer),
    opening: null,
    openProblem: null,
    open: jest.fn(),
    opened: null,
    back: () => {},
    leave: () => {},
  };
  return { value };
}

beforeEach(() => {
  forgetFeedMaps();
});

test("a routine posted has no cell yet; the drawings beside it stay", async () => {
  const { value } = door([routinePost(), HEART]);
  await render(
    <DrawingsContext.Provider value={value}>
      <DrawingsGrid publicId={ID} own={false} />
    </DrawingsContext.Provider>,
  );
  const cells = await screen.findAllByTestId("drawing-cell");
  expect(cells).toHaveLength(1);
});
