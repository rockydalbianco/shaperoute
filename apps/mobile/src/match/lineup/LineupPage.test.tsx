import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { setCurrentOwner } from "../../account/currentOwner";
import { Doors } from "../../sportmode/testing";
import { springTo } from "../../ui/motion";
import { MatchesPage } from "../MatchesPage";
import { LineupEntry } from "./LineupPage";
import { firstLineup } from "./lineupState";
import { loadLineup } from "./lineupStore";

// «Lineup» in «Matches» (TASK-579 part A1): the pitch of the model the user
// approved. Drag, two touches, the steps of the screen reader, the bench.

let mockOn = false;
jest.mock("./lineupOn", () => ({ lineupOn: () => mockOn }));
let mockStill = false;
jest.mock("../../ui/useReduceMotion", () => ({ useReduceMotion: () => mockStill }));
// The springs run on the native side: what is checked is where they go.
jest.mock("../../ui/motion", () => {
  const actual =
    jest.requireActual<typeof import("../../ui/motion")>("../../ui/motion");
  return { ...actual, springTo: jest.fn(actual.springTo) };
});
jest.mock("expo-file-system", () => jest.requireActual("../memoryFiles.testing"));
const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const SIZE = { width: 280, height: 400 };

beforeEach(() => {
  jest.useFakeTimers();
  files.clear();
  setCurrentOwner(null);
  mockOn = true;
  mockStill = false;
});
afterEach(() => jest.useRealTimers());

async function open(sport: "football" | "futsal" = "football") {
  await render(<LineupEntry sport={sport} />);
  await fireEvent.press(screen.getByRole("button", { name: "Lineup" }));
  await fireEvent(screen.getByTestId("lineup-pitch"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, ...SIZE } },
  });
  await act(async () => jest.runAllTimers());
}

const player = (shirt: number) => screen.getByTestId(`lineup-player-${shirt}`);
const said = () => screen.getByTestId("lineup-said");

/** A finger down on the player, taken by (dx, dy) and let go. */
async function drag(shirt: number, dx: number, dy: number) {
  await fireEvent(player(shirt), "responderGrant", touch(0, 0, 0, 0, 0));
  if (dx !== 0 || dy !== 0) {
    await fireEvent(player(shirt), "responderMove", touch(16, 0, 0, dx, dy));
  }
  await fireEvent(player(shirt), "responderRelease", touch(32, dx, dy, dx, dy, false));
  await act(async () => jest.runAllTimers());
}

/** Where a player is drawn, in points. */
function drawn(shirt: number): { x: number; y: number } {
  const { transform } = Object.assign(
    {},
    ...[player(shirt).props.style].flat(Infinity),
  ) as { transform: { translateX?: number; translateY?: number }[] };
  return {
    x: transform.find((one) => one.translateX !== undefined)?.translateX ?? NaN,
    y: transform.find((one) => one.translateY !== undefined)?.translateY ?? NaN,
  };
}

test("off, «Matches» has no lineup; on, it has, signed out too", async () => {
  mockOn = false;
  const page = (
    <Doors signedIn={false}>
      <MatchesPage sport="football" fetchFn={jest.fn()} />
    </Doors>
  );
  const { rerender } = await render(page);
  expect(screen.queryByTestId("lineup-open")).toBeNull();
  mockOn = true;
  await rerender(
    <Doors signedIn={false}>
      <MatchesPage sport="futsal" fetchFn={jest.fn()} />
    </Doors>,
  );
  expect(screen.getByRole("button", { name: "Lineup" })).toBeOnTheScreen();
});

test("eleven on the pitch, the goalkeeper named, and where it is kept said", async () => {
  await open();
  expect(screen.getAllByTestId(/^lineup-player-/)).toHaveLength(11);
  expect(player(1).props.accessibilityLabel).toBe("No. 1, Goalkeeper");
  expect(screen.getByText("Your lineup stays on this phone.")).toBeOnTheScreen();
  expect(files.size).toBe(0);
});

test("another formation moves the players and is kept", async () => {
  await open("futsal");
  expect(screen.getAllByTestId(/^lineup-player-/)).toHaveLength(5);
  jest.mocked(springTo).mockClear();
  await fireEvent.press(screen.getByRole("radio", { name: "2-2" }));
  const spots = loadLineup("futsal").spots;
  const goals = jest.mocked(springTo).mock.calls.map(([, to]) => to);
  expect(goals).toContain(spots[2].x * SIZE.width);
  expect(goals).toContain(spots[2].y * SIZE.height);
  expect(loadLineup("futsal").formation).toBe("2-2");
});

test("a finger drags a player to a spot of its own; «Reset positions» brings it back", async () => {
  await open();
  await drag(10, 20, 60);
  const start = firstLineup("football").spots[9];
  const [kept] = [loadLineup("football").spots[9]];
  expect(kept.x).toBeCloseTo(start.x + 20 / SIZE.width);
  expect(kept.y).toBeCloseTo(start.y + 60 / SIZE.height);
  expect(drawn(10).x).toBeCloseTo(kept.x * SIZE.width, 0);
  await fireEvent.press(screen.getByTestId("lineup-reset"));
  expect(loadLineup("football").spots[9]).toEqual(start);
});

test("let go over another, the two swap", async () => {
  await open();
  const { spots } = firstLineup("football");
  await drag(
    2,
    (spots[4].x - spots[1].x) * SIZE.width,
    (spots[4].y - spots[1].y) * SIZE.height,
  );
  expect(loadLineup("football").order.slice(1, 5)).toEqual([4, 2, 3, 1]);
  expect(loadLineup("football").spots).toEqual(spots);
  expect(said()).toHaveTextContent("No. 2 and No. 5 swapped");
});

test("without dragging: a touch picks, a touch on the grass puts there", async () => {
  await open();
  await drag(10, 0, 0);
  expect(player(10).props.accessibilityState).toEqual({ selected: true });
  expect(player(11).props.accessibilityHint).toBe("Swap with No. 10");
  await fireEvent.press(screen.getByTestId("lineup-grass"), {
    nativeEvent: { locationX: 140, locationY: 120 },
  });
  expect(loadLineup("football").spots[9]).toEqual({ x: 0.5, y: 0.3 });
  expect(player(10).props.accessibilityState).toEqual({ selected: false });
});

test("the screen reader picks, swaps and moves a step", async () => {
  await open();
  const act2 = (shirt: number, actionName: string) =>
    fireEvent(player(shirt), "accessibilityAction", { nativeEvent: { actionName } });
  await act2(3, "activate");
  await act2(4, "activate");
  expect(loadLineup("football").order.slice(2, 4)).toEqual([3, 2]);
  const before = loadLineup("football").spots[0];
  await act2(1, "left");
  expect(loadLineup("football").spots[0].x).toBeLessThan(before.x);
});

test("«Bring on» asks who goes off, then substitutes", async () => {
  await open();
  await fireEvent.changeText(screen.getByTestId("lineup-name-14"), "Rocky");
  await fireEvent.press(screen.getByTestId("lineup-bring-on-14"));
  expect(said()).toHaveTextContent("First tap who goes off.");
  await drag(11, 0, 0);
  await fireEvent.press(screen.getByTestId("lineup-bring-on-14"));
  expect(said()).toHaveTextContent("Rocky on, No. 11 off");
  expect(player(14).props.accessibilityLabel).toBe("Rocky");
  expect(screen.queryByTestId("lineup-player-11")).toBeNull();
  expect(loadLineup("football").names[13]).toBe("Rocky");
});

test("with «Reduce Motion» a player is at once where it goes", async () => {
  mockStill = true;
  await open("futsal");
  await fireEvent.press(screen.getByRole("radio", { name: "3-1" }));
  const spot = loadLineup("futsal").spots[1];
  expect(drawn(2).x).toBeCloseTo(spot.x * SIZE.width);
  expect(drawn(2).y).toBeCloseTo(spot.y * SIZE.height);
});

/** A responder event of one finger that went down at (0, 0), with the touch
 * history PanResponder reads its move from. */
function touch(
  ms: number,
  prevX: number,
  prevY: number,
  x: number,
  y: number,
  active = true,
) {
  return {
    nativeEvent: {
      pageX: x,
      pageY: y,
      touches: active ? [{ pageX: x, pageY: y }] : [],
      changedTouches: [{ pageX: x, pageY: y }],
    },
    touchHistory: {
      numberActiveTouches: active ? 1 : 0,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: ms,
      touchBank: [
        {
          touchActive: active,
          startPageX: 0,
          startPageY: 0,
          startTimeStamp: 0,
          currentPageX: x,
          currentPageY: y,
          currentTimeStamp: ms,
          previousPageX: prevX,
          previousPageY: prevY,
          previousTimeStamp: Math.max(0, ms - 16),
        },
      ],
    },
  };
}
