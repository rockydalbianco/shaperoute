import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { exerciseAreas } from "./routineItems";
import { RoutineEditor } from "./RoutineEditor";

// TASK-466 part E: the editor of a routine of one's own, at its limits.

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

function press(testID: string) {
  return act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
}

test("the areas of the body are offered, each with its exercises", async () => {
  await render(
    <RoutineEditor routine={null} onSave={() => "kept"} onClose={() => {}} />,
  );
  await press("routine-add");
  for (const area of exerciseAreas()) {
    for (const exercise of area.exercises) {
      expect(screen.getByTestId(`routine-pick-${exercise.key}`)).toBeOnTheScreen();
    }
  }
});

test("twenty exercises at most: «Add exercises» is off past them", async () => {
  await render(
    <RoutineEditor routine={null} onSave={() => "kept"} onClose={() => {}} />,
  );
  await press("routine-add");
  for (let n = 0; n < 20; n += 1) {
    await press("routine-pick-quad");
  }
  expect(screen.getByTestId("routine-pick-quad")).toBeDisabled();
  expect(screen.getByTestId("routine-pick-quad")).toHaveAccessibilityValue({
    text: "20",
  });
  await press("routine-chooser-done");
  expect(screen.getByTestId("routine-add")).toBeDisabled();
  expect(screen.getByTestId("routine-total")).toHaveTextContent(/· 20 exercises$/);
});

test("refused as one past the twenty routines: said, the page stays", async () => {
  const onSave = jest.fn(() => "full" as const);
  const onClose = jest.fn();
  await render(
    <RoutineEditor
      routine={{ name: "Mine", items: [{ exercise: "quad", seconds: 30 }] }}
      onSave={onSave}
      onClose={onClose}
    />,
  );
  await press("routine-save");
  expect(onSave).toHaveBeenCalledWith({
    name: "Mine",
    items: [{ exercise: "quad", seconds: 30 }],
  });
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByTestId("routine-full")).toHaveTextContent(
    "You already have 20 routines: delete one to add this.",
  );
  // A new routine has no «Delete routine».
  expect(screen.queryByTestId("routine-delete")).toBeNull();
});
