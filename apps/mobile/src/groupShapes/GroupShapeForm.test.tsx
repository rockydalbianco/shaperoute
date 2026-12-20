/**
 * «New group shape» (TASK-602 part B): a route from the Favorites, then its
 * title, pieces (2 to one per member, 20 at most) and days (1 to 30, 7 if
 * left); the API's «one going at a time» in the user's words.
 */
import favorite from "@shaperoute/shared-types/fixtures/favorite.json";
import favorites from "@shaperoute/shared-types/fixtures/favorites.json";
import walked from "@shaperoute/shared-types/fixtures/favorite-request-walks.json";
import fixture from "@shaperoute/shared-types/fixtures/group-shape.json";
import { fireEvent, render, screen } from "@testing-library/react-native";

import type { FavoriteRequest } from "../api/favorites";
import { fakeApi, SignedIn } from "../groups/testing";
import { GroupShapeForm, maxPieces, shapeRequest } from "./GroupShapeForm";

const GROUP = fixture.group_id;
const FAVORITE = favorites.favorites[0];

test("as many pieces as members, from 2 to 20", () => {
  expect(maxPieces(1)).toBe(2);
  expect(maxPieces(3)).toBe(3);
  expect(maxPieces(45)).toBe(20);
});

test("the request is the route as kept, with title, pieces and days", () => {
  const request = favorite as unknown as FavoriteRequest;
  const body = shapeRequest(
    { id: favorite.id, request: { ...request, title: null } },
    "  Our star ",
    3,
    7,
  );
  expect(body).toMatchObject({
    city: favorite.city,
    shape: "star",
    distance_m: favorite.distance_m,
    route_m: favorite.route_m,
    points: favorite.points,
    title: "Our star",
    pieces: 3,
    days: 7,
  });
  expect(body).not.toHaveProperty("walks");
  // A word with the pen up keeps its walks: the API says no to it.
  const pen = shapeRequest(
    { id: "pen", request: walked as unknown as FavoriteRequest },
    "Hi",
    2,
    1,
  );
  expect(pen.walks).toEqual(walked.walks);
});

async function shown(fetchFn: typeof fetch, members = 3) {
  const onDone = jest.fn();
  await render(
    <SignedIn>
      <GroupShapeForm
        groupId={GROUP}
        members={members}
        onClose={() => {}}
        onDone={onDone}
        fetchFn={fetchFn}
        apiKey={null}
      />
    </SignedIn>,
  );
  await fireEvent.press(await screen.findByTestId(`outing-favorite-${FAVORITE.id}`));
  expect(await screen.findByTestId("group-shape-form")).toBeTruthy();
  return onDone;
}

const FAVORITES = {
  "GET /me/favorites": { status: 200, body: favorites },
  [`GET /me/favorites/${FAVORITE.id}`]: { status: 200, body: favorite },
};

test("a favorite chosen, the form starts the shape with one piece per member", async () => {
  const { fetchFn, calls } = fakeApi({
    ...FAVORITES,
    [`POST /groups/${GROUP}/shapes`]: { status: 201, body: fixture },
  });
  const onDone = await shown(fetchFn);
  expect(screen.getByText("New group shape")).toBeTruthy();
  expect(
    screen.getByText("Draw one big shape together: each member runs one piece."),
  ).toBeTruthy();
  expect(screen.getByTestId("group-shape-pieces-value")).toHaveTextContent("3");
  expect(screen.getByTestId("group-shape-days-value")).toHaveTextContent("7");
  // No more pieces than members.
  await fireEvent.press(screen.getByTestId("group-shape-pieces-more"));
  expect(screen.getByTestId("group-shape-pieces-value")).toHaveTextContent("3");
  await fireEvent.press(screen.getByTestId("group-shape-pieces-less"));
  await fireEvent.press(screen.getByTestId("group-shape-days-more"));
  await fireEvent.changeText(
    screen.getByTestId("group-shape-title"),
    "Star of the lake",
  );
  await fireEvent.press(screen.getByTestId("group-shape-create"));
  expect(onDone).toHaveBeenCalledWith(fixture);
  const sent = (fetchFn as unknown as jest.Mock).mock.calls.at(-1)!;
  expect(JSON.parse(String(sent[1].body))).toMatchObject({
    title: "Star of the lake",
    pieces: 2,
    days: 8,
    shape: "star",
  });
  expect(calls.at(-1)).toEqual({ method: "POST", path: `/groups/${GROUP}/shapes` });
});

test("a group with a shape going is told to wait", async () => {
  const { fetchFn } = fakeApi({
    ...FAVORITES,
    [`POST /groups/${GROUP}/shapes`]: {
      status: 409,
      body: {
        error: {
          code: "http_error",
          message: "The group has a shape going already: wait for it to end.",
          suggested_distance_m: null,
          reason: null,
        },
      },
    },
  });
  const onDone = await shown(fetchFn);
  await fireEvent.press(screen.getByTestId("group-shape-create"));
  expect(
    await screen.findByText("The group has a shape going already: wait for it to end."),
  ).toBeTruthy();
  expect(onDone).not.toHaveBeenCalled();
});
