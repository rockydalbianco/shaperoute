import fixture from "@shaperoute/shared-types/fixtures/activities.json";
import { act, renderHook } from "@testing-library/react-native";

import type { Activity } from "../api/activities";
import { NO_BODY } from "../body/bodyProfile";
import { hubActivityKcal } from "./activityEnergy";
import { useListKcal } from "./useListKcal";
import { forgetNutrition, writeActivityKcal } from "./useNutrition";

// The calories at the end of an activity in the private list (TASK-575 D1):
// MuW's estimate, or the number the user wrote over it, «(edited)».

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

/** The run of the fixture: 4007 m in 19 minutes. */
const STAR = fixture.activities[0] as unknown as Activity;

afterEach(async () => {
  await act(async () => {
    forgetNutrition();
  });
  disk.files.clear();
});

test("shows MuW's estimate of the activity", async () => {
  const kcal = hubActivityKcal(STAR, NO_BODY);
  expect(kcal).toBeGreaterThan(0);
  const { result } = await renderHook(() => useListKcal(STAR, NO_BODY));
  expect(result.current).toBe(`${Math.round(kcal)} kcal`);
});

test("shows the number written by hand, edited, and follows a new one", async () => {
  await act(async () => {
    writeActivityKcal(STAR.id, 250);
  });
  const { result } = await renderHook(() => useListKcal(STAR, NO_BODY));
  expect(result.current).toBe("250 kcal (edited)");
  await act(async () => {
    writeActivityKcal(STAR.id, 300);
  });
  expect(result.current).toBe("300 kcal (edited)");
});

test("shows nothing for an activity that counts for nothing", async () => {
  const unknown = { ...STAR, activity: "no_such_sport" } as unknown as Activity;
  const { result } = await renderHook(() => useListKcal(unknown, NO_BODY));
  expect(result.current).toBeNull();
});
