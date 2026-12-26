import { act, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { TabBarRoomContext } from "../tabs/tabBarRoom";
import { space } from "../theme/tokens";
import { NutritionPage } from "./NutritionPage";
import type { MemoryDisk } from "./photo/memoryDisk";
import { forgetNutrition, seeNotice } from "./useNutrition";

// The way back from the new «Nutrition» (TASK-694), on for everybody: with
// its switch off the page is the one of before, with nothing around it and
// nothing at its foot.

jest.mock("./nutritionLookOn", () => ({ NUTRITION_LOOK_ON: false }));
jest.mock("../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () =>
  jest.requireActual("./photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

afterEach(async () => {
  await act(async () => forgetNutrition());
  disk.files.clear();
});

test("the new look is on for everybody, not only in the testers' preview", () => {
  const { NUTRITION_LOOK_ON } =
    jest.requireActual<typeof import("./nutritionLookOn")>("./nutritionLookOn");
  expect(NUTRITION_LOOK_ON).toBe(true);
});

test("off, «Diary» is the one of before and the page is its list alone", async () => {
  await act(async () => {
    seeNotice();
  });
  await render(
    <TabBarRoomContext.Provider value={60}>
      <NutritionPage today="2026-12-18" />
    </TabBarRoomContext.Provider>,
  );
  expect(screen.getByTestId("diary-day")).toHaveTextContent("Today");
  expect(screen.getByTestId("weight-row")).toBeOnTheScreen();
  for (const id of ["nutrition-day", "nutrition-dock", "diary-days", "diary-hero"]) {
    expect(screen.queryByTestId(id)).toBeNull();
  }
  // No view of its own around the list, and the foot as tall as before.
  const root = screen.toJSON();
  expect(Array.isArray(root) ? null : root?.props.testID).toBe("nutrition-page");
  const { contentContainerStyle } = screen.getByTestId("nutrition-page").props;
  expect(StyleSheet.flatten(contentContainerStyle).paddingBottom).toBe(space.xxl + 60);
});
