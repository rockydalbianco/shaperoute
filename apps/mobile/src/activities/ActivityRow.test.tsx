import activities from "@shaperoute/shared-types/fixtures/activities.json";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import type { Account } from "../account/useAccount";
import type { Activity } from "../api/activities";
import { FeedMapShooter, forgetFeedMaps } from "../feed/FeedMaps";
import { FollowsContext } from "../social/followsDoor";
import { ActivityRow } from "./ActivityRow";
import { startedLabel } from "./activityText";

// A run in the list of «My activities» (TASK-456): headed by the title of
// its post when it has one, and with «Delete» in its «…», not in sight.

// The maps are on only in the testers' preview (`DRAWING_MAPS_ON`): on here,
// and off in the tests that say what everybody else sees.
const mockMaps = { on: true };
jest.mock("./drawingMapsOn", () => ({
  get DRAWING_MAPS_ON() {
    return mockMaps.on;
  },
}));

beforeEach(() => {
  mockMaps.on = true;
});

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

const STAR = activities.activities[0] as unknown as Activity;
const WHEN = startedLabel(STAR.started_at);
// With «Nutrition» on (TASK-489, since 2026-12-02) the facts end with the
// calories the day's balance counts for the run: MuW's estimate.
const FACTS = "Trento · Star, 4.01 km · 19:00 · 4:45 /km · 280 kcal";

function row(title: string | null, isPublic = false) {
  const onOpen = jest.fn();
  const onDelete = jest.fn();
  return {
    onOpen,
    onDelete,
    shown: render(
      <ActivityRow
        activity={STAR}
        isPublic={isPublic}
        title={title}
        opening={false}
        onOpen={onOpen}
        onDelete={onDelete}
      />,
    ),
  };
}

test("a run whose post has a title is headed by it, with the day and the time under it", async () => {
  const { onOpen, shown } = row("My first star", true);
  await shown;
  expect(screen.getByTestId("activity-heading")).toHaveTextContent("My first star");
  expect(screen.getByText(WHEN)).toBeOnTheScreen();
  expect(screen.getByText("Trento · Star")).toBeOnTheScreen();
  // A screen reader hears the title first, then the run as before.
  await fireEvent.press(
    screen.getByRole("button", {
      name: `My first star, ${WHEN}, ${FACTS}, public, open on the map`,
    }),
  );
  expect(onOpen).toHaveBeenCalledTimes(1);
});

test("a run without a post, or with a post without a title, is headed by its day as before", async () => {
  await row(null).shown;
  expect(screen.getByTestId("activity-heading")).toHaveTextContent(WHEN);
  // Once: not under itself too.
  expect(screen.getAllByText(WHEN)).toHaveLength(1);
  expect(
    screen.getByRole("button", { name: `${WHEN}, ${FACTS}, open on the map` }),
  ).toBeOnTheScreen();
});

test("«Delete» is in the «…» of the row, and asks before the run goes", async () => {
  const { onDelete, shown } = row("My first star");
  await shown;
  expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  // The «…» says which run it is of.
  const more = screen.getByRole("button", { name: "More" });
  expect(more.props.accessibilityHint).toBe("My first star");

  await fireEvent.press(more);
  await fireEvent.press(screen.getByRole("button", { name: "Delete" }));
  expect(screen.getByText("Delete this run? It cannot be undone.")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Keep it" }));
  await waitFor(() =>
    expect(screen.queryByText("Delete this run? It cannot be undone.")).toBeNull(),
  );
  expect(onDelete).not.toHaveBeenCalled();

  // Opened again it starts from its choices, not from the question.
  await fireEvent.press(screen.getByRole("button", { name: "More" }));
  expect(screen.queryByText("Delete this run? It cannot be undone.")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull(),
  );
  expect(onDelete).not.toHaveBeenCalled();

  await fireEvent.press(screen.getByRole("button", { name: "More" }));
  await fireEvent.press(screen.getByRole("button", { name: "Delete" }));
  await fireEvent.press(screen.getByRole("button", { name: "Delete run" }));
  expect(onDelete).toHaveBeenCalledTimes(1);
});

// «Post to Feed» in the «…» (TASK-546): the account of the row.
const ACCOUNT = {
  state: { status: "signedIn", session: {} },
  sessionEnded: jest.fn(),
} as unknown as Account;

function signedInRow(isPublic: boolean) {
  return render(
    <FollowsContext.Provider
      value={{ apiUrl: "http://api", account: ACCOUNT, openProfile: jest.fn() }}
    >
      <ActivityRow
        activity={STAR}
        isPublic={isPublic}
        title={null}
        opening={false}
        onOpen={jest.fn()}
        onDelete={jest.fn()}
      />
    </FollowsContext.Provider>,
  );
}

test("the «…» of a run nobody else sees has «Post to Feed», which opens the form of its post", async () => {
  await signedInRow(false);
  expect(screen.queryByRole("button", { name: "Post to Feed" })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "More" }));
  expect(screen.getByRole("button", { name: "Delete" })).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Edit post" })).toBeNull();

  await fireEvent.press(screen.getByRole("button", { name: "Post to Feed" }));
  expect(screen.getByRole("header", { name: "Post to Feed" })).toBeOnTheScreen();
  // «Done» closes the form and the «…» with it.
  await fireEvent.press(screen.getByRole("button", { name: "Done" }));
  await waitFor(() =>
    expect(screen.queryByRole("header", { name: "Post to Feed" })).toBeNull(),
  );
  expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
});

test("the «…» of a public run has «Edit post» instead", async () => {
  await signedInRow(true);
  await fireEvent.press(screen.getByRole("button", { name: "More" }));
  expect(screen.getByRole("button", { name: "Edit post" })).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Post to Feed" })).toBeNull();
});

test("without an account the «…» has neither: a post is the account's", async () => {
  await row(null).shown;
  await fireEvent.press(screen.getByRole("button", { name: "More" }));
  expect(screen.getByRole("button", { name: "Delete" })).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Post to Feed" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Edit post" })).toBeNull();
});

test("the run's drawing lies on the map of where it was, once its picture comes", async () => {
  // TASK-670: as a drawing of the profile's grid, in the row's own square.
  forgetFeedMaps();
  await render(
    <>
      <FeedMapShooter width={358} height={222} />
      <ActivityRow
        activity={STAR}
        isPublic={false}
        title={null}
        opening={false}
        onOpen={jest.fn()}
        onDelete={jest.fn()}
      />
    </>,
  );
  const hidden = { includeHiddenElements: true };
  // Until the picture comes, the lines on the dark as before.
  expect(screen.queryByTestId("run-drawing-map", hidden)).toBeNull();
  const page = screen.getByTestId("feed-map-page", hidden);
  await fireEvent(page, "message", { nativeEvent: { data: '{"type":"ready"}' } });
  const picture = "data:image/jpeg;base64,AAAA";
  await fireEvent(page, "message", {
    nativeEvent: {
      data: JSON.stringify({
        type: "shot",
        key: `activity:${STAR.id}:88x88`,
        image: picture,
      }),
    },
  });
  const map = screen.getByTestId("run-drawing-map", hidden);
  expect(map).toHaveProp("source", { uri: picture });
  // Under the route and the run, which stay drawn over it.
  expect(map.parent?.children[0]).toBe(map);
  expect(map.parent?.children.length).toBeGreaterThan(1);
});

test("where the maps are off the row is the one of before: its drawing on the dark, no map asked", async () => {
  mockMaps.on = false;
  forgetFeedMaps();
  await render(
    <>
      <FeedMapShooter width={358} height={222} />
      <ActivityRow
        activity={STAR}
        isPublic={false}
        title={null}
        opening={false}
        onOpen={jest.fn()}
        onDelete={jest.fn()}
      />
    </>,
  );
  const hidden = { includeHiddenElements: true };
  expect(screen.queryByTestId("feed-map-page", hidden)).toBeNull();
  expect(screen.queryByTestId("run-drawing-map", hidden)).toBeNull();
  expect(screen.getAllByTestId("run-drawing-route", hidden).length).toBeGreaterThan(0);
});
