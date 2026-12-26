/**
 * «For reps» in «History» of an exercise (TASK-640): the estimated max at 1,
 * 3, 5, 8, 10 and 12 reps, a touch for its share of the max; none where the
 * number over the chart is no estimate, none with the switch off.
 */
import type { GymHistory, GymHistoryPoint } from "@shaperoute/shared-types";
import catalog from "@shaperoute/shared-types/fixtures/gym-exercises.json";
import example from "@shaperoute/shared-types/fixtures/gym-history.json";
import { fireEvent, render, screen } from "@testing-library/react-native";

import type { Units } from "../units/units";
import { ExerciseHistory } from "./ExerciseHistoryPage";
import { TABLE_REPS } from "./repTable";
import { RepTableCard } from "./RepTableCard";

// The switch: on in the testers' preview only, on here to test the table.
let mockOn = true;
jest.mock("./repTableOn", () => ({
  get REP_TABLE_ON() {
    return mockOn;
  },
}));

const history = example as GymHistory;
/** The example without its last workout, which had only long sets: the
 * number over the chart is the estimate of the second, 96.25 kg. */
const estimated: GymHistory = { ...history, points: history.points.slice(0, 2) };

/** An exercise whose last workout gave `value`. */
function lastOf(value: number, more: Partial<GymHistory> = {}): GymHistory {
  const point: GymHistoryPoint = { ...history.points[1], value };
  return { ...estimated, points: [history.points[0], point], ...more };
}

async function page(shown: GymHistory, units: Units = "km"): Promise<void> {
  await render(
    <ExerciseHistory
      title="Bench press"
      state={{
        history: shown,
        off: false,
        failed: false,
        loadMore: null,
        loadingMore: false,
      }}
      units={units}
      nowMs={Date.UTC(2026, 10, 20, 12)}
      onBack={() => undefined}
    />,
  );
}

function tiles(): (string | undefined)[] {
  return TABLE_REPS.map(
    (reps) => screen.getByTestId(`rep-table-${reps}`).props.accessibilityLabel,
  );
}

beforeEach(() => {
  mockOn = true;
});

test("the max of the card over it, for each number of reps", async () => {
  await page(estimated);
  expect(screen.getByTestId("history-latest")).toHaveTextContent("96.3 kg");
  expect(screen.getByRole("header", { name: "For reps" })).toBeOnTheScreen();
  expect(tiles()).toEqual([
    "1 rep, 96.3 kg, 100%",
    "3 reps, 87.5 kg, 91%",
    "5 reps, 82.5 kg, 86%",
    "8 reps, 75 kg, 79%",
    "10 reps, 72.5 kg, 75%",
    "12 reps, 70 kg, 71%",
  ]);
  expect(screen.getByText("Estimated from your sets. Not a test.")).toBeOnTheScreen();
});

test("a touch writes the share of the max, another the weight again", async () => {
  await page(estimated);
  const five = () => screen.getByTestId("rep-table-5");
  expect(five()).toHaveTextContent("5 reps82.5 kg");
  await fireEvent.press(five());
  expect(five()).toHaveTextContent("5 reps86%");
  // Only the one touched.
  expect(screen.getByTestId("rep-table-8")).toHaveTextContent("8 reps75 kg");
  await fireEvent.press(five());
  expect(five()).toHaveTextContent("5 reps82.5 kg");
});

test("in pounds, and a dumbbell's light max by finer weights", async () => {
  await page(estimated, "mi");
  expect(screen.getByTestId("history-latest")).toHaveTextContent("212.2 lb");
  expect(tiles().slice(0, 3)).toEqual([
    "1 rep, 212.2 lb, 100%",
    "3 reps, 195 lb, 91%",
    "5 reps, 180 lb, 86%",
  ]);
  await page(lastOf(10, { exercise: "lateral_raise" }));
  expect(tiles().slice(0, 3)).toEqual([
    "1 rep, 10 kg, 100%",
    "3 reps, 9 kg, 91%",
    "5 reps, 8.5 kg, 86%",
  ]);
  // The same number on the barbell goes by its plates.
  await page(lastOf(10));
  expect(tiles().slice(0, 2)).toEqual(["1 rep, 10 kg, 100%", "3 reps, 10 kg, 91%"]);
});

test("an exercise of one's own with a weight has it too", async () => {
  const { exercise: _key, ...own } = lastOf(10);
  await page({ ...own, name: "Cable twist" });
  expect(tiles()[1]).toBe("3 reps, 9 kg, 91%");
});

test("none where the number over the chart is no estimate", async () => {
  const none = async (shown: GymHistory) => {
    await render(<RepTableCard history={shown} units="km" />);
    expect(screen.queryByTestId("rep-table")).toBeNull();
  };
  // The last workout had only long sets: its number is its heaviest kg.
  await none(history);
  // No workout with a weight yet.
  await none({ ...history, points: [] });
  // A set of the body, a timed one, a cardio block.
  for (const measure of ["reps", "duration_s", "distance_m"] as const) {
    await none({ ...estimated, measure });
  }
});

test("none on the machines whose weight helps: more reps ask for more of it", async () => {
  const helped = catalog.exercises.filter(
    (exercise) => exercise.kind === "load" && exercise.scale === null,
  );
  expect(helped).toHaveLength(2);
  for (const { key } of helped) {
    await render(
      <RepTableCard history={lastOf(50.67, { exercise: key })} units="km" />,
    );
    expect(screen.queryByTestId("rep-table")).toBeNull();
  }
});

test("off, the history is as it was", async () => {
  mockOn = false;
  await page(estimated);
  expect(screen.queryByText("For reps")).toBeNull();
  expect(screen.getByTestId("history-latest")).toHaveTextContent("96.3 kg");
  expect(screen.getByText("Records")).toBeOnTheScreen();
});
