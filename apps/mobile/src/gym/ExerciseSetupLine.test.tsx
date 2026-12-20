/**
 * «My setup» under the name in «History» (TASK-630 part A, the user's
 * choices and texts of 2026-12-21): a grey line, «My setup» when empty;
 * touching it opens a sheet with one field. Nothing with the switch off.
 */
import type { GymHistory } from "@shaperoute/shared-types";
import example from "@shaperoute/shared-types/fixtures/gym-history.json";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { setCurrentOwner } from "../account/currentOwner";
import { ExerciseHistory } from "./ExerciseHistoryPage";
import {
  exerciseSetup,
  forgetExerciseSetups,
  saveExerciseSetup,
} from "./exerciseSetup";
import { ExerciseSetupLine } from "./ExerciseSetupLine";
import type { ExerciseHistoryState } from "./useExerciseHistory";

jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../ui/SheetModal", () => ({
  SheetModal: ({
    visible,
    testID,
    children,
  }: {
    visible: boolean;
    testID?: string;
    children: ReactNode;
  }) => {
    const { View: MockView } =
      jest.requireActual<typeof import("react-native")>("react-native");
    return visible ? <MockView testID={testID}>{children}</MockView> : null;
  },
}));
// The switch: off in the app until the user's yes, on here to test the line.
let mockOn = true;
jest.mock("./exerciseSetupOn", () => ({
  get EXERCISE_SETUP_ON() {
    return mockOn;
  },
}));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const history = example as GymHistory;

function state(more: Partial<ExerciseHistoryState> = {}): ExerciseHistoryState {
  return {
    history,
    off: false,
    failed: false,
    loadMore: null,
    loadingMore: false,
    ...more,
  };
}

async function historyPage(more: Partial<ExerciseHistoryState> = {}): Promise<void> {
  await render(
    <ExerciseHistory
      title="Bench press"
      state={state(more)}
      units="km"
      nowMs={Date.UTC(2026, 10, 20, 12)}
      onBack={() => undefined}
    />,
  );
}

beforeEach(() => {
  files.clear();
  setCurrentOwner(null);
  forgetExerciseSetups();
  mockOn = true;
});

test("off, «History» has no line", async () => {
  mockOn = false;
  saveExerciseSetup("bench_press", "Bench 3");
  await historyPage();
  expect(screen.getByText("Bench press")).toBeOnTheScreen();
  expect(screen.queryByTestId("exercise-setup")).toBeNull();
});

test("on, «My setup» under the name when there is no note", async () => {
  await historyPage();
  const line = screen.getByTestId("exercise-setup");
  expect(line).toHaveTextContent("My setup");
  expect(line.props.accessibilityHint).toBe("Change my setup");
});

test("the note of this exercise, on at most two lines", async () => {
  saveExerciseSetup("bench_press", "Bench 3 · wide grip");
  saveExerciseSetup("leg_press", "Seat 4");
  await historyPage();
  expect(screen.getByText("Bench 3 · wide grip").props.numberOfLines).toBe(2);
  expect(screen.queryByText("Seat 4")).toBeNull();
});

test("no line while the history is not known", async () => {
  await historyPage({ history: null });
  expect(screen.queryByTestId("exercise-setup")).toBeNull();
});

test("written in the sheet, saved, and kept", async () => {
  await render(<ExerciseSetupLine setupKey="leg_press" />);
  await fireEvent.press(screen.getByTestId("exercise-setup"));
  const input = screen.getByTestId("exercise-setup-input");
  expect(input.props.placeholder).toBe("e.g. Seat 4 · narrow grip");
  expect(input.props.maxLength).toBe(80);
  expect(
    screen.getByText("Only on this phone: nobody else sees it."),
  ).toBeOnTheScreen();
  expect(screen.queryByTestId("exercise-setup-clear")).toBeNull();
  await fireEvent.changeText(input, "  Seat 4 · pin 6 ");
  await fireEvent.press(screen.getByTestId("exercise-setup-save"));
  expect(screen.queryByTestId("exercise-setup-sheet")).toBeNull();
  expect(screen.getByTestId("exercise-setup")).toHaveTextContent("Seat 4 · pin 6");
  forgetExerciseSetups();
  expect(exerciseSetup("leg_press")).toBe("Seat 4 · pin 6");
});

test("«Cancel» keeps the note as it was", async () => {
  saveExerciseSetup("leg_press", "Seat 4");
  await render(<ExerciseSetupLine setupKey="leg_press" />);
  await fireEvent.press(screen.getByTestId("exercise-setup"));
  await fireEvent.changeText(screen.getByTestId("exercise-setup-input"), "Seat 9");
  await fireEvent.press(screen.getByTestId("exercise-setup-cancel"));
  expect(screen.queryByTestId("exercise-setup-sheet")).toBeNull();
  expect(exerciseSetup("leg_press")).toBe("Seat 4");
});

test("«Clear» takes the note out", async () => {
  saveExerciseSetup("leg_press", "Seat 4");
  await render(<ExerciseSetupLine setupKey="leg_press" />);
  await fireEvent.press(screen.getByTestId("exercise-setup"));
  await fireEvent.press(screen.getByTestId("exercise-setup-clear"));
  expect(exerciseSetup("leg_press")).toBe("");
  expect(screen.getByTestId("exercise-setup")).toHaveTextContent("My setup");
});

test("another account on the phone sees its own notes", async () => {
  setCurrentOwner(7);
  saveExerciseSetup("leg_press", "Seat 4");
  setCurrentOwner(8);
  await render(<ExerciseSetupLine setupKey="leg_press" />);
  expect(screen.getByTestId("exercise-setup")).toHaveTextContent("My setup");
});
