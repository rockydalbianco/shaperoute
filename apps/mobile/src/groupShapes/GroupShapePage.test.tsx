/**
 * The page of a group shape (TASK-602 part B): the shape drawn by pieces,
 * how far the group got, the pieces with whose they are; «Take this piece»,
 * «Leave», «Start», «Use an activity I did» and «Cancel group shape».
 */
import type { GroupShape } from "@shaperoute/shared-types";
import cuts from "@shaperoute/shared-types/fixtures/group-shape-pieces.json";
import fixture from "@shaperoute/shared-types/fixtures/group-shape.json";
import run from "@shaperoute/shared-types/fixtures/group-shape-piece-run.json";
import activities from "@shaperoute/shared-types/fixtures/activities.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Alert } from "react-native";

import { FavoritesContext, type FavoritesDoor } from "../favorites/favoritesDoor";
import { askedGroup, closeGroupPage, openGroupPage } from "../groups/groupDoor";
import { fakeApi, SignedIn } from "../groups/testing";
import {
  GroupShapePage,
  pieceColors,
  pieceSegments,
  pieceState,
  problemOf,
  shapeStatus,
} from "./GroupShapePage";

const SHAPE = fixture as unknown as GroupShape;
const ID = SHAPE.id;
const PAGE = `/group-shapes/${ID}`;
/** A day after the start: six days left. */
const NOW = Date.parse("2026-12-10T08:00:00Z");

async function shown(
  fetchFn: typeof fetch,
  { show = jest.fn() }: { show?: jest.Mock } = {},
) {
  const onBack = jest.fn();
  const onChanged = jest.fn();
  await render(
    <SignedIn>
      <FavoritesContext.Provider value={{ show } as unknown as FavoritesDoor}>
        <GroupShapePage
          groupId={SHAPE.group_id}
          shapeId={ID}
          onBack={onBack}
          onChanged={onChanged}
          fetchFn={fetchFn}
          apiKey={null}
          now={() => NOW}
        />
      </FavoritesContext.Provider>
    </SignedIn>,
  );
  return { onBack, onChanged, show };
}

test("the cuts of the examples are drawn in one frame, every piece", () => {
  for (const cut of cuts.cuts) {
    const pieces = cut.pieces.map((points) => ({
      points: points as [number, number][],
    }));
    const segments = pieceSegments(pieces, 300, 200, 10);
    expect(new Set(segments.map((s) => s.piece)).size).toBe(cut.n);
    for (const s of segments) {
      expect(s.left + s.length / 2).toBeGreaterThanOrEqual(9.5);
      expect(s.left + s.length / 2).toBeLessThanOrEqual(290.5);
      expect(s.top).toBeGreaterThanOrEqual(9.5);
      expect(s.top).toBeLessThanOrEqual(190.5);
    }
  }
});

test("a free piece is faint, the others take their person's colour", () => {
  const colors = pieceColors(SHAPE.pieces);
  expect(colors[0]).not.toBe(colors[2]);
  expect(colors[1]).not.toBe(colors[2]);
  expect(pieceColors([{ ...SHAPE.pieces[0], person: null }])[0]).not.toBe(colors[2]);
});

test("a piece says whose it is, and a done one without a name says done", () => {
  expect(SHAPE.pieces.map(pieceState)).toEqual(["Done by bob", "Yours", "Free"]);
  expect(pieceState({ ...SHAPE.pieces[0], person: null })).toBe("Done");
  expect(pieceState({ ...SHAPE.pieces[1], mine: false })).toBe("Taken by ada");
});

test("a piece done by who left the group: a former member, no name (part A2)", () => {
  const former = { ...SHAPE.pieces[0], person: null, former_member: true };
  expect(pieceState(former)).toBe("Done by a former member");
  expect(pieceState({ ...SHAPE.pieces[0], former_member: false })).toBe("Done by bob");
});

function refused(message: string) {
  return {
    kind: "api_error" as const,
    retryAfterS: null,
    code: "http_error" as const,
    message,
    suggested_distance_m: null,
  };
}

test("a refused change says what happened, in the server's words (part A2)", () => {
  for (const message of [
    "Someone holds this piece already.",
    "This piece is done already.",
    "This group shape is over.",
    "This activity drew another piece of this shape already.",
  ]) {
    expect(problemOf(refused(message))).toBe(message);
  }
  expect(problemOf(refused("You don't hold this piece."))).toBe(
    "Something went wrong.",
  );
  expect(problemOf({ kind: "unreachable", url: "http://api" })).toBe(
    "Something went wrong.",
  );
});

test("a piece taken meanwhile: the page says so and reads the shape again", async () => {
  const free: GroupShape = {
    ...SHAPE,
    pieces: SHAPE.pieces.map((piece) =>
      piece.n === 2 ? { ...piece, state: "free", person: null, mine: false } : piece,
    ),
  };
  const now: GroupShape = {
    ...free,
    pieces: free.pieces.map((piece) =>
      piece.n === 3
        ? { ...piece, state: "held", person: SHAPE.pieces[1].person, mine: false }
        : piece,
    ),
  };
  const { fetchFn, calls } = fakeApi({
    [`GET ${PAGE}`]: [
      { status: 200, body: free },
      { status: 200, body: now },
    ],
    [`PUT ${PAGE}/pieces/3`]: {
      status: 409,
      body: {
        error: { code: "http_error", message: "Someone holds this piece already." },
      },
    },
  });
  const { onChanged } = await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("group-shape-take-3"));
  expect(await screen.findByText("Someone holds this piece already.")).toBeTruthy();
  expect(await screen.findByText("Taken by ada")).toBeTruthy();
  expect(screen.queryByTestId("group-shape-take-3")).toBeNull();
  expect(onChanged).not.toHaveBeenCalled();
  expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([
    `GET ${PAGE}`,
    `PUT ${PAGE}/pieces/3`,
    `GET ${PAGE}`,
  ]);
});

test("how far the group got: going, done together, or time up", () => {
  expect(shapeStatus(SHAPE, NOW)).toBe("1 of 3 pieces done · 6 days 0 h left");
  expect(shapeStatus({ ...SHAPE, status: "done" }, NOW)).toBe("Done together");
  expect(shapeStatus({ ...SHAPE, status: "over" }, NOW)).toBe(
    "Time is up: 1 of 3 pieces drawn.",
  );
});

test("the page: the shape, its status and its pieces, the holder's buttons", async () => {
  const { fetchFn } = fakeApi({ [`GET ${PAGE}`]: { status: 200, body: SHAPE } });
  await shown(fetchFn);
  expect(await screen.findByText(SHAPE.title)).toBeTruthy();
  expect(screen.getByTestId("group-shape-status")).toHaveTextContent(
    "1 of 3 pieces done · 6 days 0 h left",
  );
  expect(screen.getByText("Done by bob")).toBeTruthy();
  expect(screen.getByTestId("group-shape-start-2")).toBeTruthy();
  expect(screen.getByTestId("group-shape-use-2")).toBeTruthy();
  expect(screen.getByTestId("group-shape-leave-2")).toBeTruthy();
  // One piece at a time: holding piece 2, piece 3 is not offered.
  expect(screen.queryByTestId("group-shape-take-3")).toBeNull();
  expect(screen.getByTestId("group-shape-cancel")).toBeTruthy();
});

test("«Leave» frees the piece, and then a free one may be taken", async () => {
  const left: GroupShape = {
    ...SHAPE,
    pieces: SHAPE.pieces.map((piece) =>
      piece.n === 2 ? { ...piece, state: "free", person: null, mine: false } : piece,
    ),
  };
  const { fetchFn, calls } = fakeApi({
    [`GET ${PAGE}`]: { status: 200, body: SHAPE },
    [`DELETE ${PAGE}/pieces/2`]: { status: 200, body: left },
    [`PUT ${PAGE}/pieces/3`]: { status: 200, body: SHAPE },
  });
  const { onChanged } = await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("group-shape-leave-2"));
  expect(await screen.findByTestId("group-shape-take-3")).toBeTruthy();
  expect(onChanged).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByTestId("group-shape-take-3"));
  expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([
    `GET ${PAGE}`,
    `DELETE ${PAGE}/pieces/2`,
    `PUT ${PAGE}/pieces/3`,
  ]);
});

/** The account's activities: one run in the shape's days, a ride in them,
 * an imported run in them, and the examples of September, before. */
const MINE = {
  ...activities,
  activities: [
    {
      ...activities.activities[0],
      id: "inside0001",
      started_at: "2026-12-09T17:00:00Z",
    },
    {
      ...activities.activities[0],
      id: "ride000001",
      activity: "cycling",
      started_at: "2026-12-09T18:00:00Z",
    },
    {
      ...activities.activities[0],
      id: "import0001",
      source: "file",
      started_at: "2026-12-09T19:00:00Z",
    },
    ...activities.activities,
  ],
};

test("«Use an activity I did» offers the right ones, and a covered piece is done", async () => {
  const { fetchFn, calls } = fakeApi({
    [`GET ${PAGE}`]: { status: 200, body: SHAPE },
    "GET /me/activities?limit=50": { status: 200, body: MINE },
    [`POST ${PAGE}/pieces/2/run`]: { status: 200, body: run },
  });
  const { onChanged } = await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("group-shape-use-2"));
  expect(await screen.findByTestId("group-shape-activity-inside0001")).toBeTruthy();
  expect(screen.queryByTestId("group-shape-activity-ride000001")).toBeNull();
  expect(screen.queryByTestId("group-shape-activity-import0001")).toBeNull();
  expect(
    screen.queryByTestId(`group-shape-activity-${activities.activities[0].id}`),
  ).toBeNull();
  await fireEvent.press(screen.getByTestId("group-shape-activity-inside0001"));
  expect(await screen.findByText("Piece done!")).toBeTruthy();
  expect(onChanged).toHaveBeenCalledTimes(1);
  expect(calls.at(-1)).toEqual({ method: "POST", path: `${PAGE}/pieces/2/run` });
});

test("an activity that covers too little says so, and nothing changes", async () => {
  const { fetchFn } = fakeApi({
    [`GET ${PAGE}`]: { status: 200, body: SHAPE },
    "GET /me/activities?limit=50": { status: 200, body: MINE },
    [`POST ${PAGE}/pieces/2/run`]: {
      status: 200,
      body: { ...run, done: false, covered: 0.41, shape: SHAPE },
    },
  });
  await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("group-shape-use-2"));
  await fireEvent.press(await screen.findByTestId("group-shape-activity-inside0001"));
  expect(
    await screen.findByText(
      "This activity doesn't follow the piece enough: cover at least 80% of it.",
    ),
  ).toBeTruthy();
  expect(screen.getByText("Yours")).toBeTruthy();
});

test("«Start» puts the piece on the map, and its «←» comes back to the shape", async () => {
  openGroupPage(SHAPE.group_id);
  const { fetchFn } = fakeApi({ [`GET ${PAGE}`]: { status: 200, body: SHAPE } });
  const { show } = await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("group-shape-start-2"));
  expect(show).toHaveBeenCalledTimes(1);
  const [detail, back] = show.mock.calls[0];
  expect(detail).toMatchObject({
    title: "A heart for the river · Piece 2",
    points: SHAPE.pieces[1].points,
  });
  // The group's page goes, for the map.
  expect(askedGroup()).toBeNull();
  await act(async () => back());
  expect(askedGroup()).toEqual({ id: SHAPE.group_id, shape: ID });
  closeGroupPage();
});

test("«Cancel group shape» asks first, then the page goes", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const { fetchFn, calls } = fakeApi({
    [`GET ${PAGE}`]: { status: 200, body: SHAPE },
    [`DELETE ${PAGE}`]: { status: 204 },
  });
  const { onBack, onChanged } = await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("group-shape-cancel"));
  expect(alert.mock.calls[0][0]).toBe("Cancel group shape");
  expect(calls.some((c) => c.method === "DELETE")).toBe(false);
  await act(async () => {
    await alert.mock.calls[0][2]![1]!.onPress!();
  });
  expect(calls.at(-1)).toEqual({ method: "DELETE", path: PAGE });
  expect(onBack).toHaveBeenCalled();
  expect(onChanged).toHaveBeenCalled();
  alert.mockRestore();
});
