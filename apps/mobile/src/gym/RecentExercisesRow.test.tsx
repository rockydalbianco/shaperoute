/**
 * «Recent» on top of «+ Exercise» (TASK-653): what was done in the last four
 * weeks, over the groups; a touch adds it; not while searching nor in a
 * group; nothing at all when there is nothing, signed out, or switched off.
 */
import type { GymSet } from "@shaperoute/shared-types";
import { fireEvent, render, screen, within } from "@testing-library/react-native";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { ExercisePicker } from "./ExercisePicker";
import { keepGymWaiting } from "./gymOutbox";
import type { Entry } from "./setKinds";

// The switch: on in the testers' preview only, on here to test the row.
let mockOn = true;
jest.mock("./recentExercisesOn", () => ({
  get RECENT_EXERCISES_ON() {
    return mockOn;
  },
}));
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const OWNER = 7;

/** A workout of `days` ago, saved on the phone. */
function done(key: string, days: number, sets: Partial<GymSet>[]): void {
  const at = new Date(Date.now() - days * 86_400_000).toISOString();
  keepGymWaiting({
    owner: OWNER,
    key,
    request: {
      started_at: at,
      ended_at: at,
      sets: sets.map((set) => ({
        kind: "load",
        reps: 8,
        load_kg: 60,
        at_s: 60,
        live: true,
        ...set,
      })),
    },
  });
}

async function picker(
  owner: number | null = OWNER,
  recentFits?: (entry: Entry) => boolean,
) {
  const onPick = jest.fn();
  await render(
    <ActivitiesContext.Provider value={{ owner } as unknown as ActivitiesDoor}>
      <ExercisePicker onPick={onPick} onClose={jest.fn()} recentFits={recentFits} />
    </ActivitiesContext.Provider>,
  );
  return onPick;
}

beforeEach(() => {
  mockOn = true;
  files.clear();
  done("a", 1, [{ exercise: "back_squat" }, { exercise: "bench_press" }]);
  done("b", 4, [{ exercise: "bench_press" }]);
  done("c", 9, [{ name: "Tyre flip", kind: "bodyweight", load_kg: undefined }]);
});

test("the most often first, over the groups, each with its name", async () => {
  await picker();
  const row = within(screen.getByTestId("recent-exercises"));
  expect(row.getByText("Recent")).toBeOnTheScreen();
  expect(row.getAllByRole("button").map((tile) => tile.props.testID)).toEqual([
    "recent-bench_press",
    "recent-back_squat",
    "recent-name:tyre flip",
  ]);
  // In as many lines as the grid's, so that names alike stay apart.
  expect(row.getByText("Bench press").props.numberOfLines).toBe(3);
  expect(row.getByText("Tyre flip")).toBeOnTheScreen();
  const drawn = JSON.stringify(screen.toJSON());
  expect(drawn.indexOf('"recent-exercises"')).toBeLessThan(
    drawn.indexOf('"group-grid"'),
  );
});

test("a touch adds it at once, as the grid does", async () => {
  const onPick = await picker();
  await fireEvent.press(screen.getByTestId("recent-bench_press"));
  expect(onPick).toHaveBeenLastCalledWith({ exercise: "bench_press", kind: "load" });
  await fireEvent.press(screen.getByTestId("recent-name:tyre flip"));
  expect(onPick).toHaveBeenLastCalledWith({ name: "Tyre flip", kind: "bodyweight" });
});

test("not while searching, nor in a group", async () => {
  await picker();
  await fireEvent.changeText(screen.getByTestId("exercise-search"), "sq");
  expect(screen.queryByTestId("recent-exercises")).toBeNull();
  await fireEvent.changeText(screen.getByTestId("exercise-search"), "");
  expect(screen.getByTestId("recent-exercises")).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("group-legs"));
  expect(screen.queryByTestId("recent-exercises")).toBeNull();
});

test("only those that fit where it opens", async () => {
  await picker(OWNER, (entry) => "exercise" in entry);
  expect(screen.getByTestId("recent-back_squat")).toBeOnTheScreen();
  expect(screen.queryByTestId("recent-name:tyre flip")).toBeNull();
});

test("nothing at all: another account, signed out, or switched off", async () => {
  for (const owner of [OWNER + 1, null]) {
    await picker(owner);
    expect(screen.getByTestId("group-grid")).toBeOnTheScreen();
    expect(screen.queryByText("Recent")).toBeNull();
    await screen.unmount();
  }
  mockOn = false;
  await picker();
  expect(screen.getByTestId("group-grid")).toBeOnTheScreen();
  expect(screen.queryByText("Recent")).toBeNull();
});
