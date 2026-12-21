/**
 * A workout at the gym made small (TASK-633, ADR-0479): «Minimize workout»
 * takes its screen away and leaves a bar with the exercise, the set and the
 * time; a touch brings it back; a rest over and the end of the workout bring
 * it back by themselves.
 */
import type { Session } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { GymWorkoutHost } from "./GymWorkoutHost";
import { forgetRestQuestion } from "./restAlert";
import { changeWorkout, forgetHeldWorkout, startGymWorkout } from "./useWorkout";
import { minimizeWorkout, restoreWorkout } from "./useWorkoutMinimized";
import { finishWorkout } from "./workout";
import { WorkoutBar } from "./WorkoutBar";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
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

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const signedIn = session as Session;
const OWNER = signedIn.user.id;
const T0 = Date.UTC(2026, 10, 5, 17);

function follows(): FollowsDoor {
  return {
    apiUrl: "http://api",
    account: {
      state: { status: "signedIn", session: signedIn },
      sessionEnded: () => {},
    },
    openProfile: () => {},
  } as unknown as FollowsDoor;
}

const refresh = jest.fn();

function activities(signed = true): ActivitiesDoor {
  return {
    signedIn: signed,
    owner: signed ? OWNER : null,
    refresh,
    signIn: jest.fn(),
  } as unknown as ActivitiesDoor;
}

async function show() {
  await render(
    <FollowsContext.Provider value={follows()}>
      <ActivitiesContext.Provider value={activities()}>
        <GymWorkoutHost />
        <WorkoutBar />
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>,
  );
}

async function wait(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  files.clear();
  forgetHeldWorkout();
  forgetRestQuestion();
  restoreWorkout();
  jest.useFakeTimers({ now: T0 });
});

afterEach(() => {
  jest.useRealTimers();
});

async function startBench() {
  await show();
  await act(async () => startGymWorkout());
  await fireEvent.press(screen.getByTestId("group-chest"));
  await fireEvent.press(screen.getByTestId("exercise-bench_press"));
}

test("no bar without a workout, nor while its screen shows", async () => {
  await show();
  expect(screen.queryByTestId("gym-workout-bar")).toBeNull();
  await act(async () => startGymWorkout());
  await fireEvent.press(screen.getByTestId("group-chest"));
  await fireEvent.press(screen.getByTestId("exercise-bench_press"));
  expect(screen.getByTestId("gym-workout")).toBeOnTheScreen();
  expect(screen.queryByTestId("gym-workout-bar")).toBeNull();
});

test("Minimize workout: the bar in place of the screen, a touch brings it back", async () => {
  await startBench();
  await wait(60_000);
  await fireEvent.press(screen.getByRole("button", { name: "Minimize workout" }));
  expect(screen.queryByTestId("gym-workout")).toBeNull();
  expect(screen.getByRole("button", { name: "Back to workout" })).toBeOnTheScreen();
  expect(screen.getByTestId("gym-bar-what")).toHaveTextContent("Bench press · Set 1");
  const before = screen.getByTestId("gym-bar-clock").props.children as string;
  // The time goes on in the bar.
  await wait(5_000);
  expect(screen.getByTestId("gym-bar-clock").props.children).not.toBe(before);

  await fireEvent.press(screen.getByTestId("gym-workout-bar"));
  expect(screen.getByTestId("gym-workout")).toBeOnTheScreen();
  expect(screen.queryByTestId("gym-workout-bar")).toBeNull();
  expect(screen.getByText("Bench press")).toBeOnTheScreen();
});

test("through a rest the bar counts it down; at its end the workout is back", async () => {
  await startBench();
  await fireEvent.changeText(screen.getByTestId("set-reps"), "10");
  await fireEvent.changeText(screen.getByTestId("set-load_kg"), "60");
  await fireEvent.press(screen.getByTestId("log-set"));
  expect(screen.getByTestId("rest-clock")).toHaveTextContent("1:30");
  await fireEvent.press(screen.getByTestId("gym-minimize"));
  expect(screen.getByTestId("gym-bar-rest")).toHaveTextContent("1:30");
  expect(screen.getByTestId("gym-bar-resting")).toHaveTextContent("Rest");
  expect(screen.getByTestId("gym-bar-what")).toHaveTextContent("Bench press · Set 2");
  await wait(30_000);
  expect(screen.getByTestId("gym-bar-rest")).toHaveTextContent("1:00");
  await wait(62_000);
  expect(screen.queryByTestId("gym-workout-bar")).toBeNull();
  expect(screen.getByTestId("gym-workout")).toBeOnTheScreen();
});

test("what was typed in the boxes of a set is there again", async () => {
  await startBench();
  await fireEvent.changeText(screen.getByTestId("set-reps"), "7");
  await fireEvent.changeText(screen.getByTestId("set-load_kg"), "82.5");
  await fireEvent.press(screen.getByTestId("gym-minimize"));
  await fireEvent.press(screen.getByTestId("gym-workout-bar"));
  expect(screen.getByTestId("set-reps").props.value).toBe("7");
  expect(screen.getByTestId("set-load_kg").props.value).toBe("82.5");
});

test("Paused shows in the bar", async () => {
  await startBench();
  await fireEvent.press(screen.getByTestId("gym-pause"));
  await fireEvent.press(screen.getByTestId("gym-minimize"));
  expect(screen.getByTestId("gym-bar-paused")).toHaveTextContent("Paused");
});

test("the workout ended while small shows its end, without the bar", async () => {
  await startBench();
  await fireEvent.press(screen.getByTestId("gym-minimize"));
  expect(screen.getByTestId("gym-workout-bar")).toBeOnTheScreen();
  await act(async () => {
    changeWorkout((going, at) => finishWorkout(going, at));
  });
  expect(screen.queryByTestId("gym-workout-bar")).toBeNull();
});

test("the next workout starts whole", async () => {
  await startBench();
  const first = { key: "gym-old", endedMs: null } as Parameters<
    typeof minimizeWorkout
  >[0];
  await act(async () => minimizeWorkout(first));
  // Another workout was made small: this one stays whole.
  expect(screen.getByTestId("gym-workout")).toBeOnTheScreen();
  expect(screen.queryByTestId("gym-workout-bar")).toBeNull();
});
