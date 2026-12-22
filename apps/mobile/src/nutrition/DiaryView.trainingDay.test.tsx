import fixture from "@shaperoute/shared-types/fixtures/activities.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import type { Activity } from "../api/activities";
import { saveLanguageChoice } from "../i18n/language";
import { DiaryView } from "./DiaryView";
import { loadSettings } from "./nutritionStore";
import { forgetNutrition, writeDayKind, writeTarget } from "./useNutrition";

// «On training days» in the diary (TASK-647 B), switched on. The diary
// while it is off is tried in DiaryView.test.tsx.
jest.mock("./trainingTargetOn", () => ({ TRAINING_TARGET_ON: true }));

// The page stands still, as with «Reduce Motion»: its numbers are there at
// once. What moves is tried in CountUp.test.tsx and Ring.test.tsx.
jest.mock("../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

// The phone's documents folder, in memory, as in nutritionStore.test.ts.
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
  return { File, Paths: { document: { uri: "file:///documents/" } }, files };
});

const disk = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const TODAY = "2026-11-23";
/** 18:00 of TODAY on the phone. */
const EVENING = new Date(2026, 10, 23, 18, 0);
const STAR = fixture.activities[0] as unknown as Activity;
const MORNING_RUN: Activity = {
  ...STAR,
  id: "run",
  activity: "running",
  started_at: new Date(2026, 10, 23, 7, 10).toISOString(),
};
const MORNING_WALK: Activity = { ...MORNING_RUN, id: "walk", activity: "walking" };

afterEach(async () => {
  await act(async () => {
    saveLanguageChoice("phone");
    forgetNutrition();
  });
  disk.files.clear();
});

function door(list: Activity[]): ActivitiesDoor {
  return {
    status: "ready",
    list,
    more: false,
    loadingMore: false,
    problem: null,
    loadMore: () => {},
  } as unknown as ActivitiesDoor;
}

async function showDiary(list: Activity[] = []) {
  await render(
    <ActivitiesContext.Provider value={door(list)}>
      <DiaryView today={TODAY} now={EVENING} />
    </ActivitiesContext.Provider>,
  );
}

test("without a number for training days the line is the one of before", async () => {
  writeTarget(2000);
  await showDiary([MORNING_RUN]);
  expect(screen.getByText("My daily target 2000 kcal (set by you)")).toBeOnTheScreen();
  expect(screen.getByTestId("diary-left")).toHaveTextContent("Left 2000 kcal");
  expect(screen.queryByTestId("diary-day-kind")).toBeNull();
});

test("a day without activities is a rest day, with the usual number", async () => {
  writeTarget(2000, false, 2400);
  await showDiary();
  expect(screen.getByText("Rest day · 2000 kcal (set by you)")).toBeOnTheScreen();
  expect(screen.getByTestId("diary-left")).toHaveTextContent("Left 2000 kcal");
  expect(screen.getByTestId("diary-day-kind")).toHaveTextContent(
    "Mark as training day",
  );
});

test("a day with a run is a training day, with the second number", async () => {
  writeTarget(2000, false, 2400);
  await showDiary([MORNING_RUN]);
  expect(screen.getByText("Training day · 2400 kcal (set by you)")).toBeOnTheScreen();
  expect(screen.getByTestId("diary-left")).toHaveTextContent("Left 2400 kcal");
  expect(screen.getByTestId("diary-day-kind")).toHaveTextContent("Mark as rest day");
});

test("a walk alone makes no training day", async () => {
  writeTarget(2000, false, 2400);
  await showDiary([MORNING_WALK]);
  expect(screen.getByText("Rest day · 2000 kcal (set by you)")).toBeOnTheScreen();
});

test("the tap makes the day a training day before the workout, for that day only", async () => {
  writeTarget(2000, false, 2400);
  await showDiary();
  await fireEvent.press(screen.getByTestId("diary-day-kind"));
  expect(screen.getByText("Training day · 2400 kcal (set by you)")).toBeOnTheScreen();
  expect(screen.getByTestId("diary-left")).toHaveTextContent("Left 2400 kcal");
  expect(loadSettings().dayKinds).toEqual({ [TODAY]: "training" });
  // The day before is still a rest day.
  await fireEvent.press(screen.getByTestId("diary-previous"));
  expect(screen.getByText("Rest day · 2000 kcal (set by you)")).toBeOnTheScreen();
});

test("a tap back to what the activities say takes the mark away", async () => {
  writeTarget(2000, false, 2400);
  await showDiary([MORNING_RUN]);
  await fireEvent.press(screen.getByTestId("diary-day-kind"));
  expect(screen.getByText("Rest day · 2000 kcal (set by you)")).toBeOnTheScreen();
  expect(loadSettings().dayKinds).toEqual({ [TODAY]: "rest" });
  await fireEvent.press(screen.getByTestId("diary-day-kind"));
  expect(screen.getByText("Training day · 2400 kcal (set by you)")).toBeOnTheScreen();
  expect(loadSettings().dayKinds).toEqual({});
});

test("a day marked by hand stays so whatever its activities", async () => {
  writeTarget(2000, false, 2400);
  writeDayKind(TODAY, "rest", "training", EVENING);
  await showDiary([MORNING_RUN]);
  expect(screen.getByText("Rest day · 2000 kcal (set by you)")).toBeOnTheScreen();
});

test("the sheet writes the second number, and «Remove target» takes both", async () => {
  writeTarget(2000);
  await showDiary([MORNING_RUN]);
  await fireEvent.press(screen.getByTestId("diary-target"));
  await fireEvent.changeText(screen.getByTestId("training-target-input"), "2500");
  await fireEvent.press(screen.getByTestId("target-save"));
  expect(loadSettings()).toMatchObject({ target: 2000, trainingTarget: 2500 });
  expect(screen.getByText("Training day · 2500 kcal (set by you)")).toBeOnTheScreen();

  await fireEvent.press(screen.getByTestId("diary-target"));
  expect(screen.getByTestId("training-target-input")).toHaveDisplayValue("2500");
  await fireEvent.press(screen.getByTestId("target-remove"));
  expect(loadSettings()).toMatchObject({ target: null, trainingTarget: null });
  expect(screen.getByText("Set my daily target")).toBeOnTheScreen();
});
