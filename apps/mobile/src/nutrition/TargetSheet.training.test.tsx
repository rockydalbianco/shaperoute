import { fireEvent, render, screen } from "@testing-library/react-native";
import { TargetSheet } from "./TargetSheet";

// «On training days» (TASK-647) switched on; the sheet while it is off is
// tried in TargetSheet.test.tsx.
jest.mock("./trainingTargetOn", () => ({ TRAINING_TARGET_ON: true }));

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

// MuW's estimate is tried in EstimateBox.test.tsx: here it is a button that
// gives 1800, as «Use this number» does.
jest.mock("./EstimateBox", () => {
  const { Pressable, Text } =
    jest.requireActual<typeof import("react-native")>("react-native");
  return {
    EstimateBox: ({ onUse }: { onUse: (kcal: number) => void }) => (
      <Pressable onPress={() => onUse(1800)} testID="estimate-use">
        <Text>Use this number</Text>
      </Pressable>
    ),
  };
});
jest.mock("./useUsualUse", () => ({ useUsualUse: () => null }));

async function show(target: number | null, trainingTarget: number | null = null) {
  const onTarget = jest.fn();
  await render(
    <TargetSheet
      visible
      target={target}
      trainingTarget={trainingTarget}
      onTarget={onTarget}
      onClose={() => {}}
    />,
  );
  return onTarget;
}

test("the second field shows the number for training days", async () => {
  await show(2000, 2400);
  expect(screen.getByTestId("training-target-input")).toHaveDisplayValue("2400");
  expect(screen.getByText("On training days")).toBeTruthy();
  expect(screen.getByTestId("training-target-hint")).toHaveTextContent(
    "Optional. Your own number for days with a workout or another activity; walks don't count. MuW never suggests one.",
  );
});

test("it starts empty, and saved empty is none", async () => {
  const onTarget = await show(2000);
  expect(screen.getByTestId("training-target-input")).toHaveDisplayValue("");
  await fireEvent.press(screen.getByTestId("target-save"));
  expect(onTarget).toHaveBeenCalledWith(2000, false, null);
});

test("a number written is saved beside the target", async () => {
  const onTarget = await show(2000);
  await fireEvent.changeText(screen.getByTestId("training-target-input"), "2400");
  await fireEvent.press(screen.getByTestId("target-save"));
  expect(onTarget).toHaveBeenCalledWith(2000, false, 2400);
});

test("the estimate taken stays the estimate, the second number stays the user's", async () => {
  const onTarget = await show(null);
  await fireEvent.press(screen.getByTestId("estimate-use"));
  await fireEvent.changeText(screen.getByTestId("training-target-input"), "2300");
  await fireEvent.press(screen.getByTestId("target-save"));
  expect(onTarget).toHaveBeenCalledWith(1800, true, 2300);
});

test("a second number that is no target keeps «Save» off", async () => {
  const onTarget = await show(2000);
  await fireEvent.changeText(screen.getByTestId("training-target-input"), "0");
  expect(screen.getByTestId("target-save")).toBeDisabled();
  await fireEvent.press(screen.getByTestId("target-save"));
  expect(onTarget).not.toHaveBeenCalled();
});

test("without a target the second field cannot be written", async () => {
  await show(null);
  expect(screen.getByTestId("training-target-input")).toHaveProp("editable", false);
  await fireEvent.changeText(screen.getByTestId("target-input"), "2000");
  expect(screen.getByTestId("training-target-input")).toHaveProp("editable", true);
});

test("«Remove target» says nothing of the second number: both go", async () => {
  const onTarget = await show(2000, 2400);
  await fireEvent.press(screen.getByTestId("target-remove"));
  expect(onTarget).toHaveBeenCalledWith(null, false);
});
