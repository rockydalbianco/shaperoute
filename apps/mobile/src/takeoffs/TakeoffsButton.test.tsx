import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color } from "../theme/tokens";

import { TakeoffsButton } from "./TakeoffsButton";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-location", () => ({
  getForegroundPermissionsAsync: jest.fn(async () => ({ granted: false })),
  getLastKnownPositionAsync: jest.fn(async () => null),
}));
jest.mock("react-native-webview");

test("off, nothing shows", async () => {
  await render(<TakeoffsButton on={false} />);
  expect(screen.queryByTestId("takeoffs-button")).toBeNull();
});

test("on, «Takeoffs» opens the map", async () => {
  await render(<TakeoffsButton on />);
  expect(screen.queryByTestId("takeoffs-map")).toBeNull();
  await fireEvent.press(screen.getByTestId("takeoffs-button"));
  expect(screen.getByTestId("takeoffs-map")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("takeoffs-close"));
  expect(screen.queryByTestId("takeoffs-map")).toBeNull();
});

test("a row with its square in the air's indigo, read as «Takeoffs» (TASK-523 G4)", async () => {
  await render(<TakeoffsButton on />);
  expect(screen.getByRole("button", { name: "Takeoffs" })).toBeOnTheScreen();
  expect(
    StyleSheet.flatten(
      screen.getByTestId("takeoffs-button-square", { includeHiddenElements: true })
        .props.style,
    ),
  ).toMatchObject({ backgroundColor: color.sport.air });
});
