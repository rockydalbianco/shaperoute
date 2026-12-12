/**
 * A run of a plan with shapes in the card of today (TASK-600 part C,
 * ADR-0466; texts approved by the user on 2026-12-08): «Draw: circle · 4 km»
 * opens «Draw» with the shape written; intervals «no shape today, just the
 * pace». With the switch off the card is as it always was.
 */
import calendar from "@shaperoute/shared-types/fixtures/gym-calendar.json";
import plans from "@shaperoute/shared-types/fixtures/gym-plans.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { GymPlan, Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { forgetPlanDay, planDayOf } from "../route/drawShapeDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { GymDrawGuide } from "./GymDrawGuide";
import { comingShape } from "./NextWorkout";
import { forgetPlans } from "./plans";
import { forgetShapeNoteSeen, SHAPE_NOTE_FILE } from "./shapeNoteSeen";

let mockShapesOn = false;
jest.mock("./shapePlansOn", () => ({
  get SHAPE_PLANS_ON() {
    return mockShapesOn;
  },
}));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
// The plans kept on the phone, in memory (as in GymDrawGuideToday.test.tsx).
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const FOLLOWS = {
  apiUrl: "http://api",
  account: {
    state: { status: "signedIn", session: session as Session },
    sessionEnded: () => {},
  },
  openProfile: () => {},
} as unknown as FollowsDoor;

/** «Toward 10 km with shapes»: from Monday 2026-12-07, an easy run of 4 km
 * on Tuesday, 6 × 400 m on Thursday, a long run of 6 km on Sunday. */
const SHAPES = plans.plans[6] as GymPlan;
const TUESDAY = new Date(2026, 11, 8, 9);
const THURSDAY = new Date(2026, 11, 10, 9);

/** Only the clock is the test's: the timers stay real. */
function clockAt(now: Date): void {
  jest.useFakeTimers({
    now,
    doNotFake: [
      "hrtime",
      "nextTick",
      "performance",
      "queueMicrotask",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "requestIdleCallback",
      "cancelIdleCallback",
      "setImmediate",
      "clearImmediate",
      "setInterval",
      "clearInterval",
      "setTimeout",
      "clearTimeout",
    ],
  });
}

async function shown(now: Date): Promise<void> {
  clockAt(now);
  const fetchFn = jest.fn(async (url: string) =>
    String(url).includes("/me/gym-calendar")
      ? Response.json({ ...calendar, days: [], count: 0, duration_s: 0, last: null })
      : Response.json({ plans: [SHAPES] }),
  );
  await render(
    <FollowsContext.Provider value={FOLLOWS}>
      <ActivitiesContext.Provider
        value={{ owner: 7, total: 0 } as unknown as ActivitiesDoor}
      >
        <GymDrawGuide
          onStart={jest.fn()}
          fetchFn={fetchFn as unknown as typeof fetch}
        />
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>,
  );
  await act(async () => {});
}

const disk = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const NOTE =
  "The shape changes the route, not the plan: each run is the plan's distance, within 10%. If something hurts, stop and rest. This plan does not replace a doctor or a coach.";

afterEach(() => {
  mockShapesOn = false;
  disk.files.delete(`file:///documents/${SHAPE_NOTE_FILE}`);
  forgetShapeNoteSeen();
  forgetPlans();
  forgetPlanDay();
  jest.useRealTimers();
});

test("with the switch off, the run day is as it always was", async () => {
  await shown(TUESDAY);
  expect(screen.getByTestId("gym-guide-go-run")).toHaveTextContent(
    "Go to the run · 4 km",
  );
  await act(async () => fireEvent.press(screen.getByTestId("gym-guide-go-run")));
  expect(planDayOf(TUESDAY)).toBeNull();
  await shown(THURSDAY);
  expect(screen.queryByTestId("gym-guide-no-shape")).toBeNull();
});

test("an easy run draws the week's shape, and «Draw» opens with it", async () => {
  mockShapesOn = true;
  await shown(TUESDAY);
  expect(screen.getByTestId("gym-guide-go-run")).toHaveTextContent(
    "Draw: Circle · 4 km",
  );
  await act(async () => fireEvent.press(screen.getByTestId("gym-guide-go-run")));
  expect(planDayOf(TUESDAY)).toEqual({
    shape: { kind: "shape", shape: "circle" },
    metres: 4000,
    on: "2026-12-08",
  });
});

test("intervals draw nothing: just the pace", async () => {
  mockShapesOn = true;
  await shown(THURSDAY);
  expect(screen.getByTestId("gym-guide-no-shape")).toHaveTextContent(
    "Intervals: no shape today, just the pace.",
  );
  expect(screen.getByTestId("gym-guide-go-run")).toHaveTextContent(/^Go to the run/);
});

test("the coming run says its shape; with the switch off, nothing", () => {
  const program = SHAPES.program!;
  const [easy, intervals, long] = program.sessions;
  // Monday: the easy run tomorrow, the long run on Sunday.
  const monday = new Date(2026, 11, 7, 9);
  expect(comingShape(program, { session: easy, ahead: 1 }, monday)).toBeNull();
  mockShapesOn = true;
  expect(comingShape(program, { session: easy, ahead: 1 }, monday)).toEqual({
    kind: "shape",
    shape: "circle",
  });
  expect(comingShape(program, { session: intervals, ahead: 3 }, monday)).toBeNull();
  expect(comingShape(program, { session: long, ahead: 6 }, monday)).toEqual({
    kind: "shape",
    shape: "star",
  });
});

test("the safety note shows above the first run of a plan with shapes, until «OK»", async () => {
  mockShapesOn = true;
  await shown(TUESDAY);
  expect(screen.getByTestId("gym-guide-shape-note")).toHaveTextContent(NOTE, {
    exact: false,
  });
  await act(async () => fireEvent.press(screen.getByTestId("gym-guide-shape-note-ok")));
  expect(screen.queryByTestId("gym-guide-shape-note")).toBeNull();
  // Read: the next opening of the app does not show it again.
  forgetShapeNoteSeen();
  await shown(THURSDAY);
  expect(screen.getByTestId("gym-guide-no-shape")).toBeOnTheScreen();
  expect(screen.queryByTestId("gym-guide-shape-note")).toBeNull();
});

test("with the switch off, no note above the card of today", async () => {
  await shown(TUESDAY);
  expect(screen.getByTestId("gym-guide-go-run")).toBeOnTheScreen();
  expect(screen.queryByTestId("gym-guide-shape-note")).toBeNull();
});
