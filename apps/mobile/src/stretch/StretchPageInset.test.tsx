import { act, render, screen } from "@testing-library/react-native";
import { StyleSheet, type ViewStyle } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { color, space } from "../theme/tokens";
import { exerciseByKey } from "./allExercises";
import { ExercisePage } from "./ExercisePage";

// TASK-540, O21: the ✕ of a stretching page sat at a fixed 48 points, under
// the Dynamic Island on the phones that have one. The page now starts under
// the phone's own top edge, even opened from a tab's page whose frame says 0.

/** A phone with the Dynamic Island: its top edge, as the native module gives it at start. */
const ISLAND_TOP = 59;

jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  initialWindowMetrics: {
    frame: { x: 0, y: 0, width: 393, height: 852 },
    insets: { top: 59, right: 0, bottom: 34, left: 0 },
  },
}));
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));
jest.mock("./chime", () => ({ chime: () => {}, tick: () => {} }));

/** What the tab bar gives its pages: its header keeps the top edge. */
const UNDER_THE_HEADER = { top: 0, right: 0, bottom: 0, left: 0 };

/** The space above the ✕, from the bar that holds it. */
function spaceAboveClose(): number | undefined {
  let at = screen.getByTestId("stretch-exercise-close").parent;
  while (at !== null) {
    const style = StyleSheet.flatten(at.props.style) as ViewStyle | undefined;
    if (typeof style?.paddingTop === "number") {
      return style.paddingTop;
    }
    at = at.parent;
  }
  return undefined;
}

test("an exercise's ✕ is under the phone's top edge, not 48 points down", async () => {
  const exercise = exerciseByKey("neck");
  if (exercise === undefined) {
    throw new Error("no «neck» exercise");
  }
  await act(async () => {
    render(
      <SafeAreaInsetsContext.Provider value={UNDER_THE_HEADER}>
        <ExercisePage exercise={exercise} tint={color.text} onClose={() => {}} />
      </SafeAreaInsetsContext.Provider>,
    );
  });
  expect(spaceAboveClose()).toBe(ISLAND_TOP + space.sm);
});
