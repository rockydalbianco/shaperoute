/**
 * The profile's picture in the tab bar, in the black-and-yellow look
 * (TASK-666 part F1, ADR-0485): its ring, the text's colour while the
 * profile is on screen, is the look's dark where the bar lays it on the
 * yellow capsule. By itself, and with the look off, it is as it was.
 */
import { render, screen } from "@testing-library/react-native";
import { Animated, StyleSheet, View, type ViewStyle } from "react-native";

import { LookFace, TAB_LOOK } from "../tabs/tabLook";
import { color } from "../theme/tokens";
import { ProfileFace } from "./ProfileLayer";

jest.mock("react-native-webview");
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { hostUri: "192.168.1.23:8081" } },
}));
jest.mock("expo-file-system");
jest.mock("expo-location", () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));
jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);

/** A light that stays where it is put. */
function steady(value: number) {
  return new Animated.Value(value).interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });
}

/** The face drawn inside `testID`: the picture's circle with its ring. */
function faceIn(testID: string): ViewStyle {
  const [face] = screen.getByTestId(testID).children;
  if (face === undefined || typeof face === "string") {
    throw new Error(`no face drawn in ${testID}`);
  }
  return StyleSheet.flatten(face.props.style) as ViewStyle;
}

test("by itself, on screen, its ring is the text's colour, as it was", async () => {
  await render(
    <>
      <View testID="on">
        <ProfileFace selected />
      </View>
      <View testID="off">
        <ProfileFace selected={false} />
      </View>
    </>,
  );
  expect(faceIn("on").borderColor).toBe(color.text);
  expect(faceIn("on").borderWidth).toBe(1.5);
  expect(faceIn("off").borderColor).toBe(color.borderStrong);
  expect(faceIn("off").borderWidth).toBe(1);
});

test("on the look's yellow capsule its ring is the dark sign; off it, as it was", async () => {
  await render(
    <LookFace
      face={(selected) => <ProfileFace selected={selected} />}
      cover={{ lit: steady(1), unlit: steady(0) }}
      testID="face"
    />,
  );
  expect(faceIn("face-on").borderColor).toBe(TAB_LOOK.sign);
  expect(faceIn("face-on").borderWidth).toBe(1.5);
  expect(faceIn("face-off").borderColor).toBe(color.borderStrong);
  // The one on is the one shown.
  expect(screen.getByTestId("face-on")).toHaveStyle({ opacity: 1 });
  expect(screen.getByTestId("face-off")).toHaveStyle({ opacity: 0 });
});
