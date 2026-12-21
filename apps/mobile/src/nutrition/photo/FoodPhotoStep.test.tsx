import { fireEvent, render, screen } from "@testing-library/react-native";

import type { FoodPhotoRefusal } from "./foodPhotoApi";
import { FoodPhotoStep } from "./FoodPhotoStep";
import type { FoodPhoto, PickedFoodPhoto } from "./pickFoodPhoto";

// «Add from a photo», the step of «Add food» (TASK-489 part M): the words
// on where the photo goes, one photo from the library, sent; the step does
// not wait for the reading.

jest.mock("expo-file-system", () => jest.requireActual("./memoryDisk").memoryDisk());
jest.mock("expo-secure-store", () =>
  jest.requireActual("../../account/testing").memorySecureStore(),
);

const PHOTO: FoodPhoto = {
  uri: "file:///tmp/a.jpg",
  base64: "QUJD",
  width: 4,
  height: 3,
};

function step(
  picked: PickedFoodPhoto,
  refusal: FoodPhotoRefusal | null = null,
  signedIn = true,
) {
  const doors = {
    onLogIn: jest.fn(),
    onSent: jest.fn(),
    onSearch: jest.fn(),
    pick: jest.fn(async () => picked),
    send: jest.fn(async () => refusal),
  };
  return {
    ...doors,
    drawn: render(
      <FoodPhotoStep day="2026-12-03" meal="lunch" signedIn={signedIn} {...doors} />,
    ),
  };
}

test("before anything is chosen the step says where the photo goes", async () => {
  const { drawn, pick } = step({ kind: "cancelled" });
  await drawn;
  expect(screen.getByRole("header", { name: "Add from a photo" })).toBeOnTheScreen();
  expect(
    screen.getByText(/It goes to MuW's server.*the server deletes it right after/),
  ).toBeOnTheScreen();
  expect(screen.getByText("10 photos a day.")).toBeOnTheScreen();
  expect(pick).not.toHaveBeenCalled();
});

test("the photo chosen is sent for the meal, and the sheet is let go", async () => {
  const { drawn, send, onSent } = step({ kind: "picked", photo: PHOTO });
  await drawn;
  await fireEvent.press(screen.getByTestId("food-photo-choose"));
  expect(send).toHaveBeenCalledWith("2026-12-03", "lunch", PHOTO);
  expect(onSent).toHaveBeenCalledTimes(1);
});

test("no photo chosen: nothing is sent and the step is as before", async () => {
  const { drawn, send, onSent } = step({ kind: "cancelled" });
  await drawn;
  await fireEvent.press(screen.getByTestId("food-photo-choose"));
  expect(send).not.toHaveBeenCalled();
  expect(onSent).not.toHaveBeenCalled();
  expect(screen.getByTestId("food-photo-choose")).toBeEnabled();
});

test("the day's photos used up: the search is what is left", async () => {
  const { drawn, onSearch, onSent } = step(
    { kind: "picked", photo: PHOTO },
    "day_limit",
  );
  await drawn;
  await fireEvent.press(screen.getByTestId("food-photo-choose"));
  expect(screen.getByTestId("food-photo-problem")).toHaveTextContent(
    "You've used today's 10 photos. Search for the food instead.",
  );
  expect(screen.queryByTestId("food-photo-again")).toBeNull();
  await fireEvent.press(screen.getByTestId("food-photo-search"));
  expect(onSearch).toHaveBeenCalledTimes(1);
  expect(onSent).not.toHaveBeenCalled();
});

test.each<[PickedFoodPhoto, FoodPhotoRefusal | null]>([
  [{ kind: "picked", photo: PHOTO }, "unavailable"],
  [{ kind: "picked", photo: PHOTO }, "own_reading"],
  [{ kind: "too_large" }, null],
  [{ kind: "pick_failed" }, null],
])("a photo that cannot be read can be tried again", async (picked, refusal) => {
  const { drawn, onSent } = step(picked, refusal);
  await drawn;
  await fireEvent.press(screen.getByTestId("food-photo-choose"));
  expect(screen.getByTestId("food-photo-problem")).toHaveTextContent(
    "The photo could not be read. Try again, or search for the food.",
  );
  expect(onSent).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByTestId("food-photo-again"));
  expect(screen.getByTestId("food-photo-choose")).toBeEnabled();
});

test("without an account the step asks to log in, and chooses no photo", async () => {
  const { drawn, onLogIn, onSearch } = step({ kind: "cancelled" }, null, false);
  await drawn;
  expect(screen.getByTestId("food-photo-log-in-text")).toHaveTextContent(
    "Log in to add food from a photo.",
  );
  expect(screen.queryByTestId("food-photo-choose")).toBeNull();
  await fireEvent.press(screen.getByTestId("food-photo-log-in"));
  expect(onLogIn).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByText("Cancel"));
  expect(onSearch).toHaveBeenCalledTimes(1);
});

test("where the page has no way to the account, the words alone", async () => {
  await render(
    <FoodPhotoStep
      day="2026-12-03"
      meal="lunch"
      signedIn={false}
      onSent={jest.fn()}
      onSearch={jest.fn()}
    />,
  );
  expect(screen.getByText("Log in to add food from a photo.")).toBeOnTheScreen();
  expect(screen.queryByTestId("food-photo-log-in")).toBeNull();
});
