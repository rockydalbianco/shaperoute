import { fireEvent, render, screen } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { fullText, MyTakeoffStar, STAR_EMPTY, STAR_KEPT } from "./MyTakeoffStar";
import { forgetMyTakeoffs, type MyTakeoff, myTakeoffs, pressStar } from "./myTakeoffs";

// The star of «My takeoffs» on a takeoff's card (TASK-639 part A).

jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const PANAROTTA: MyTakeoff = { id: 11, name: "Panarotta", lat: 46.04, lon: 11.31 };

beforeEach(() => {
  files.clear();
  setCurrentOwner(null);
  forgetMyTakeoffs();
});

test("empty, it adds; full, it removes; a screen reader says which", async () => {
  const onPress = jest.fn();
  await render(<MyTakeoffStar site={PANAROTTA} onPress={onPress} />);
  const star = screen.getByTestId("my-takeoff-star");
  expect(star.props.accessibilityLabel).toBe("Add to my takeoffs");
  expect(screen.getByText(STAR_EMPTY)).toBeTruthy();

  await fireEvent.press(star);
  expect(onPress).toHaveBeenLastCalledWith("added");
  expect(myTakeoffs()).toEqual([PANAROTTA]);
  expect(screen.getByText(STAR_KEPT)).toBeTruthy();
  expect(screen.getByTestId("my-takeoff-star").props.accessibilityLabel).toBe(
    "Remove from my takeoffs",
  );

  await fireEvent.press(screen.getByTestId("my-takeoff-star"));
  expect(onPress).toHaveBeenLastCalledWith("removed");
  expect(myTakeoffs()).toEqual([]);
});

test("with ten kept, the star says the list is full and adds nothing", async () => {
  for (let id = 1; id <= 10; id += 1) {
    pressStar({ id, name: `Site ${id}`, lat: 46, lon: 11 });
  }
  const onPress = jest.fn();
  await render(<MyTakeoffStar site={PANAROTTA} onPress={onPress} />);
  await fireEvent.press(screen.getByTestId("my-takeoff-star"));
  expect(onPress).toHaveBeenLastCalledWith("full");
  expect(myTakeoffs().some((one) => one.id === PANAROTTA.id)).toBe(false);
  expect(fullText()).toBe("You can keep up to 10 takeoffs.");
});
