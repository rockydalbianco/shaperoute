/**
 * The end of a workout at the gym (TASK-511 part B, the user's choices of
 * 2026-11-26): the summary over the post, with the body, the exercises and
 * their sets to touch, the sets and the kilograms in all; with no set,
 * «No sets logged», the yellow on «+ Exercise» and «Save» grey.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { SignedIn } from "../health/sleepEnd.testing";
import { color } from "../theme/tokens";
import { GymEnd } from "./GymEnd";
import { GymEndSummary, liftedKg } from "./GymEndSummary";
import { finishWorkout, newWorkout, type LoggedSet } from "./workout";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () => {
  class File {
    get exists(): boolean {
      return false;
    }
    create(): void {}
    write(): void {}
    textSync(): string {
      return "";
    }
    delete(): void {}
  }
  return { File, Paths: { document: { uri: "file:///documents/" } } };
});

const BENCH: LoggedSet = {
  exercise: "bench_press",
  kind: "load",
  reps: 10,
  load_kg: 60,
  at_s: 60,
  live: true,
  n: 1,
};
const sets: LoggedSet[] = [
  BENCH,
  { ...BENCH, reps: 8, load_kg: 62.5, at_s: 200, n: 2 },
  { exercise: "pull_up", kind: "bodyweight", reps: 6, at_s: 400, live: true, n: 3 },
  { exercise: "plank", kind: "timed", duration_s: 45, at_s: 600, live: true, n: 4 },
];

test("the kilograms are the loads by their reps, nothing else", () => {
  expect(liftedKg(sets)).toBe(600 + 500);
  expect(liftedKg([])).toBe(0);
});

test("the body, the totals and each exercise with its sets", async () => {
  await render(<GymEndSummary sets={sets} units="km" onSet={() => {}} />);
  expect(screen.getByTestId("gym-end-muscles")).toBeOnTheScreen();
  expect(screen.getByTestId("gym-end-totals")).toHaveTextContent(
    "3 exercises · 4 sets · 1100 kg lifted",
  );
  expect(screen.getByText("Bench press")).toBeOnTheScreen();
  expect(screen.getByTestId("gym-set-1")).toHaveTextContent("60 kg × 10");
  expect(screen.getByTestId("gym-set-2")).toHaveTextContent("62.5 kg × 8");
  expect(screen.getByTestId("gym-set-3")).toHaveTextContent("×6");
  expect(screen.getByTestId("gym-set-4")).toHaveTextContent("0:45");
});

test("a set touched is the set to correct", async () => {
  const onSet = jest.fn();
  await render(<GymEndSummary sets={sets} units="km" onSet={onSet} />);
  await fireEvent.press(screen.getByTestId("gym-set-2"));
  expect(onSet).toHaveBeenCalledWith(sets[1]);
});

test("in pounds, and without a load no kilograms are said", async () => {
  await render(<GymEndSummary sets={sets.slice(2)} units="mi" onSet={() => {}} />);
  expect(screen.getByTestId("gym-end-totals")).toHaveTextContent(
    "2 exercises · 2 sets",
  );
});

test("with no set: «No sets logged», nothing else", async () => {
  await render(<GymEndSummary sets={[]} units="km" onSet={() => {}} />);
  expect(screen.getByText("No sets logged")).toBeOnTheScreen();
  expect(screen.queryByTestId("gym-end-totals")).toBeNull();
  // The card's face is the app's, not the route's yellow.
  const card = StyleSheet.flatten(screen.getByTestId("gym-end-summary").props.style);
  expect(card.backgroundColor).toBe(color.surface);
});

async function endOf(logged: LoggedSet[]) {
  const start = Date.now() - 3_600_000;
  const workout = {
    ...finishWorkout(newWorkout("gymkey12345", start), start + 1_800_000),
    sets: logged,
  };
  await render(
    <SignedIn>
      <GymEnd
        workout={workout}
        onSave={jest.fn(() => "kept" as const)}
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
    </SignedIn>,
  );
  await act(async () => {});
}

const yellow = (testID: string) =>
  StyleSheet.flatten(screen.getByTestId(testID).props.style).backgroundColor ===
  color.accent;

test("a workout with no set: the yellow on «+ Exercise», «Save» grey and still there", async () => {
  await endOf([]);
  expect(screen.getByText("No sets logged")).toBeOnTheScreen();
  expect(yellow("gym-end-add")).toBe(true);
  expect(yellow("gym-save")).toBe(false);
  expect(screen.getByTestId("gym-save")).toBeEnabled();
});

test("a workout with sets: the summary over the post, the yellow on «Save»", async () => {
  await endOf(sets);
  expect(screen.getByTestId("gym-end-summary")).toBeOnTheScreen();
  expect(yellow("gym-end-add")).toBe(false);
  expect(yellow("gym-save")).toBe(true);
  // A set touched opens it to correct, as before.
  await fireEvent.press(screen.getByTestId("gym-set-2"));
  expect(screen.getByTestId("gym-edit")).toBeOnTheScreen();
});
