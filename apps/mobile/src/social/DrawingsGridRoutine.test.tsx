import drawings from "@shaperoute/shared-types/fixtures/drawings.json";
import myPost from "@shaperoute/shared-types/fixtures/my-routine-post.json";
import publicProfile from "@shaperoute/shared-types/fixtures/public-profile.json";
import type { Drawing, DrawingsPage } from "@shaperoute/shared-types";
import { fireEvent, render, screen, within } from "@testing-library/react-native";

import type { AccountOutcome } from "../api/accounts";
import { forgetFeedMaps } from "../feed/FeedMaps";
import { DrawingsContext, type DrawingsDoor } from "./drawingsDoor";
import { DrawingsGrid } from "./DrawingsGrid";
import { ROUTINE_GRID_TILE_TEST_ID } from "./RoutineGridTile";

// A stretching routine posted in the grid of a profile (TASK-466 part EC):
// a cell of its own, «Stretching routine», its name and the figures of its
// first exercises, opened by a tap as every drawing is; one that cannot be
// read is left out, never shown as an empty line, and the others stay.

/** The tile is hidden from a screen reader: the cell's words are heard. */
const HIDDEN = { includeHiddenElements: true };

/** Lays out the room under the words of every routine's tile: its figures
 * take that height, at most. */
async function layOut(height: number) {
  for (const room of screen.getAllByTestId("routine-grid-figures", HIDDEN)) {
    await fireEvent(room, "layout", {
      nativeEvent: { layout: { width: 100, height, x: 0, y: 0 } },
    });
  }
}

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
  return { value, open: value.open as jest.Mock };
}

beforeEach(() => {
  forgetFeedMaps();
});

test("the cell of a routine posted shows its name and figures; a tap opens it", async () => {
  const post = routinePost();
  const { value, open } = door([post, HEART]);
  await render(
    <DrawingsContext.Provider value={value}>
      <DrawingsGrid publicId={ID} own={false} />
    </DrawingsContext.Provider>,
  );
  const cells = await screen.findAllByTestId("drawing-cell");
  expect(cells).toHaveLength(2);
  // One tile, in the cell of the routine only.
  expect(screen.getAllByTestId(ROUTINE_GRID_TILE_TEST_ID, HIDDEN)).toHaveLength(1);
  expect(screen.getByText("Stretching routine", HIDDEN)).toBeTruthy();
  expect(screen.getByText("After the long run", HIDDEN)).toBeTruthy();
  // Eight exercises: the first three have a figure, under the words.
  await layOut(40);
  expect(screen.getAllByTestId("routine-grid-figure", HIDDEN)).toHaveLength(3);
  await fireEvent.press(cells[0]);
  expect(open).toHaveBeenCalledWith(post);
});

test("a routine of exercises from a newer MuW shows only the figures it knows", async () => {
  const post = routinePost();
  const routine = post.routine;
  if (routine == null) {
    throw new Error("the example has a routine");
  }
  post.routine = {
    ...routine,
    items: [{ exercise: "fromANewerApp", seconds: 30 }, routine.items[0]],
  };
  const { value } = door([post]);
  await render(
    <DrawingsContext.Provider value={value}>
      <DrawingsGrid publicId={ID} own={false} />
    </DrawingsContext.Provider>,
  );
  await screen.findAllByTestId("drawing-cell");
  await layOut(40);
  expect(screen.getAllByTestId("routine-grid-figure", HIDDEN)).toHaveLength(1);
});

test("the figures take only the room the words leave, and none without room", async () => {
  const { value } = door([routinePost()]);
  await render(
    <DrawingsContext.Provider value={value}>
      <DrawingsGrid publicId={ID} own={false} />
    </DrawingsContext.Provider>,
  );
  await screen.findAllByTestId("drawing-cell");
  // The kind and the name on two lines each: a little room, smaller figures.
  await layOut(20);
  const figures = screen.getAllByTestId("routine-grid-figure", HIDDEN);
  expect(figures).toHaveLength(3);
  for (const figure of figures) {
    expect(figure).toHaveStyle({ width: 20, height: 20 });
  }
  // No room at all: no figure out of the square.
  await layOut(4);
  const tile = screen.getByTestId(ROUTINE_GRID_TILE_TEST_ID, HIDDEN);
  expect(within(tile).queryAllByTestId("routine-grid-figure", HIDDEN)).toHaveLength(0);
});

test("a routine posted that cannot be read has no cell; the drawings beside it stay", async () => {
  const post = { ...routinePost(), routine: { name: 3 } } as unknown as Drawing;
  const { value } = door([post, HEART]);
  await render(
    <DrawingsContext.Provider value={value}>
      <DrawingsGrid publicId={ID} own={false} />
    </DrawingsContext.Provider>,
  );
  const cells = await screen.findAllByTestId("drawing-cell");
  expect(cells).toHaveLength(1);
  expect(screen.queryByTestId(ROUTINE_GRID_TILE_TEST_ID, HIDDEN)).toBeNull();
});
