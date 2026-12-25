/**
 * «New best» at the end of a workout (TASK-664): over the summary, a line
 * for each exercise that beat a record, against the histories on the phone;
 * it follows the sets corrected; nothing when it does not know.
 */
import type { GymHistory, GymSet } from "@shaperoute/shared-types";
import { act, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";

import { OWNER, SignedIn } from "../health/sleepEnd.testing";
import { GymEnd } from "./GymEnd";
import { keepHistory, keepWorkout } from "./gymHistoryCache";
import { keepGymWaiting } from "./gymOutbox";
import { NewBestCard } from "./NewBestCard";
import type { Workout } from "./workout";

// The switch: on in the testers' preview only, on here to test the card.
let mockOn = true;
jest.mock("./newBestOn", () => ({
  get NEW_BEST_ON() {
    return mockOn;
  },
}));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const START = Date.parse("2026-12-20T17:00:00Z");
const BEFORE = "2026-12-10T17:00:00Z";

function set(exercise: string, load_kg: number, reps = 8): GymSet {
  return { exercise, kind: "load", load_kg, reps, at_s: 60, live: true };
}

function workout(sets: GymSet[]): Workout {
  return {
    key: "now",
    startedMs: START,
    pauses: [],
    current: null,
    sets: sets.map((one, n) => ({ ...one, n: n + 1 })),
    rest: null,
    rests: 0,
    restS: 0,
    restChoices: {},
    lastActiveMs: START,
    endedMs: START + 3_600_000,
    nextN: sets.length + 1,
  };
}

/** What the API gave of an exercise lifted once, at `kg` for eight. */
function lifted(exercise: string, kg: number, id = "a"): GymHistory {
  const one = set(exercise, kg);
  return {
    exercise,
    kind: "load",
    measure: "estimated_1rm_kg",
    workouts_count: 1,
    points: [
      { workout: id, started_at: BEFORE, value: kg, estimated: true, record: true },
    ],
    records: [
      { kind: "heaviest_kg", value: kg, workout: id, started_at: BEFORE, set: one },
    ],
    workouts: [{ id, started_at: BEFORE, source: "muw", sets: [one] }],
  };
}

function card(sets: GymSet[], owner = OWNER): ReactElement {
  return <NewBestCard owner={owner} workout={workout(sets)} units="km" />;
}

function lines(): string[] {
  return screen
    .queryAllByTestId("gym-new-best-line")
    .map((line) => line.props.accessibilityLabel as string);
}

beforeEach(() => {
  mockOn = true;
  files.clear();
  keepHistory(OWNER, "bench_press", lifted("bench_press", 60));
  keepHistory(OWNER, "back_squat", lifted("back_squat", 90));
});

test("a line for each exercise that beat a record, and it follows the sets", async () => {
  const view = await render(
    card([set("bench_press", 65, 6), set("back_squat", 100, 5)]),
  );
  expect(screen.getByText("🏆 New bests")).toBeOnTheScreen();
  expect(lines()).toEqual([
    "Bench press, Heaviest, 65 kg × 6",
    "Squat, Heaviest, 100 kg × 5",
  ]);
  // The squat corrected: 90 kg, as ever.
  await view.rerender(card([set("bench_press", 65, 6), set("back_squat", 90, 5)]));
  expect(screen.getByText("🏆 New best")).toBeOnTheScreen();
  expect(lines()).toEqual(["Bench press, Heaviest, 65 kg × 6"]);
  await view.rerender(card([set("bench_press", 60, 6)]));
  expect(screen.queryByTestId("gym-new-best")).toBeNull();
});

test("a workout still waiting counts; this very one never does", async () => {
  const day = { started_at: BEFORE, ended_at: BEFORE };
  keepGymWaiting({
    owner: OWNER,
    key: "b",
    request: { ...day, sets: [set("bench_press", 70), set("back_squat", 95)] },
  });
  keepGymWaiting({
    owner: OWNER,
    key: "now",
    request: { ...day, sets: [set("back_squat", 100)] },
  });
  await render(card([set("bench_press", 65), set("back_squat", 100)]));
  expect(lines()).toEqual(["Squat, Heaviest, 100 kg × 8"]);
});

test("nothing for what the phone does not know, or knows only in part", async () => {
  // Another account, an exercise never read, one with this workout in it,
  // and one the phone has only its own workouts of (TASK-653).
  await render(card([set("bench_press", 65)], OWNER + 1));
  expect(lines()).toEqual([]);
  keepHistory(OWNER, "back_squat", lifted("back_squat", 90, "now"));
  keepWorkout(OWNER, {
    key: "c",
    request: { started_at: BEFORE, ended_at: BEFORE, sets: [set("deadlift", 80)] },
  });
  await render(
    card([set("overhead_press", 50), set("back_squat", 100), set("deadlift", 100)]),
  );
  expect(lines()).toEqual([]);
});

test("five lines at most, then how many more", async () => {
  const many = [
    "bench_press",
    "back_squat",
    "deadlift",
    "overhead_press",
    "leg_press",
    "hip_thrust",
    "lat_pulldown",
  ];
  for (const exercise of many) {
    keepHistory(OWNER, exercise, lifted(exercise, 40));
  }
  await render(card(many.map((exercise) => set(exercise, 50))));
  expect(lines()).toHaveLength(5);
  expect(screen.getByTestId("gym-new-best-more")).toHaveTextContent("+ 2 more");
});

test("at the end of a workout, over its summary; off, the end is as it was", async () => {
  const end = (
    <SignedIn>
      <GymEnd
        workout={workout([set("bench_press", 65, 6)])}
        onSave={jest.fn()}
        health={null}
        sleep={null}
        heart={null}
        coach={() => ({
          calendar: async () => ({ kind: "unreachable", url: "" }),
          session: async () => ({ kind: "unreachable", url: "" }),
          plans: async () => ({ kind: "unreachable", url: "" }),
          activities: async () => ({ kind: "unreachable", url: "" }),
        })}
      />
    </SignedIn>
  );
  const view = await render(end);
  await act(async () => {});
  expect(lines()).toEqual(["Bench press, Heaviest, 65 kg × 6"]);
  const drawn = JSON.stringify(screen.toJSON());
  expect(drawn.indexOf('"gym-new-best"')).toBeLessThan(
    drawn.indexOf('"gym-end-summary"'),
  );
  await view.unmount();
  mockOn = false;
  await render(end);
  await act(async () => {});
  expect(screen.getByTestId("gym-end-summary")).toBeOnTheScreen();
  expect(lines()).toEqual([]);
});
