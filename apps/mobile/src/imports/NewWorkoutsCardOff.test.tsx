import { act, render } from "@testing-library/react-native";
import { AppState } from "react-native";

import { ActivitiesContext, useActivitiesDoor } from "../activities/activitiesDoor";
import { NEW_WORKOUTS_CARD_ON } from "../health/newWorkouts";
import type { HealthRoutes } from "../health/workoutRoutes";
import { NewWorkoutsCard } from "./NewWorkoutsCard";

// «New from your watch» switched off (TASK-598 part F, the scan of
// 2026-12-10): until the card tells from the phone alone whether MuW has a
// workout, the Feed mounts it with no reader. Even where Apple Health has
// workouts, nothing is read and nothing reaches the API: it used to ask
// GET /me/activities/{key} for workouts never added.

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
  }
  return { File, Paths: { document: { uri: "file:///documents/" } }, files };
});
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../settings/useSport", () => ({ useSport: () => "run" }));

const HOUR = 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 9, 18, 0);

// An iPhone whose Apple Health has a COROS workout with a route.
const mockPhone: HealthRoutes & {
  workouts: jest.Mock;
  track: jest.Mock;
  ask: jest.Mock;
} = {
  ask: jest.fn(async () => {}),
  workouts: jest.fn(async () => [
    {
      id: "coros",
      startMs: NOW - HOUR,
      endMs: NOW - HOUR / 2,
      metres: 5000,
      sourceName: "COROS",
      sport: "running" as const,
      hasRoute: true,
    },
  ]),
  track: jest.fn(async () => null),
};
jest.mock("../health/workoutRoutes", () => ({
  ...jest.requireActual("../health/workoutRoutes"),
  healthRoutes: () => mockPhone,
}));

test("the card's switch is off", () => {
  expect(NEW_WORKOUTS_CARD_ON).toBe(false);
});

test("mounted as the Feed mounts it, signed in: no card, nothing read, no request", async () => {
  const fetchSpy = jest.spyOn(globalThis, "fetch");
  const alreadyKept = jest.fn(async () => false);
  function Feed() {
    const nothing = useActivitiesDoor();
    return (
      <ActivitiesContext.Provider
        value={{ ...nothing, signedIn: true, owner: 7, alreadyKept }}
      >
        <NewWorkoutsCard active onAdded={() => {}} />
      </ActivitiesContext.Provider>
    );
  }
  try {
    const view = await render(<Feed />);
    // Back to the front, as when the app is opened again.
    await act(async () => {
      for (const [, handler] of (AppState.addEventListener as jest.Mock).mock.calls) {
        handler("active");
      }
    });
    expect(view.toJSON()).toBeNull();
    expect(mockPhone.workouts).not.toHaveBeenCalled();
    expect(mockPhone.track).not.toHaveBeenCalled();
    expect(mockPhone.ask).not.toHaveBeenCalled();
    expect(alreadyKept).not.toHaveBeenCalled();
    expect(fetchSpy.mock.calls.map(([url]) => String(url))).toEqual([]);
  } finally {
    fetchSpy.mockRestore();
  }
});
