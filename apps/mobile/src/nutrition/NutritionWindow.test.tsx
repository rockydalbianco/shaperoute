import { act, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { TabBarRoomContext } from "../tabs/tabBarRoom";
import { space } from "../theme/tokens";
import { NutritionWindow } from "./NutritionWindow";
import type { MemoryDisk } from "./photo/memoryDisk";
import { forgetNutrition, seeNotice } from "./useNutrition";

// «Nutrition» in a window of its own, opened from a page of the tab bar:
// the bar is not in it.

const mockLook = { on: false };
jest.mock("./nutritionLookOn", () => ({
  get NUTRITION_LOOK_ON() {
    return mockLook.on;
  },
}));
jest.mock("../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-file-system", () =>
  jest.requireActual("./photo/memoryDisk").memoryDisk(),
);

const disk = jest.requireMock<MemoryDisk>("expo-file-system");

/** What the tab bar takes at the foot of the page that opens the window. */
const BAR = 60;

afterEach(async () => {
  mockLook.on = false;
  await act(async () => forgetNutrition());
  disk.files.clear();
});

async function show() {
  await act(async () => {
    seeNotice();
  });
  await render(
    <TabBarRoomContext.Provider value={BAR}>
      <NutritionWindow open onClose={jest.fn()} />
    </TabBarRoomContext.Provider>,
  );
}

/** The room the page keeps under its last line. */
function foot(): number {
  const { contentContainerStyle } = screen.getByTestId("nutrition-page").props;
  return StyleSheet.flatten(contentContainerStyle).paddingBottom;
}

test("the yellow «Add food» of the new «Diary» is at the very foot", async () => {
  mockLook.on = true;
  await show();
  const dock = StyleSheet.flatten(screen.getByTestId("nutrition-dock").props.style);
  expect(dock.paddingBottom).toBe(space.sm);
  expect(foot()).toBe(space.xxl);
});

test("with the look off, the page keeps the foot it had", async () => {
  await show();
  expect(screen.queryByTestId("nutrition-dock")).toBeNull();
  expect(foot()).toBe(space.xxl + BAR);
});
