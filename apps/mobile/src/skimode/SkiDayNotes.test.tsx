import { fireEvent, render, screen } from "@testing-library/react-native";

import { forgetNotes, loadNotes } from "../ski/dayNotesStore";
import { SkiDayNotes } from "./SkiDayNotes";

// The rating and the après-ski of a day (TASK-549 part E): kept by the
// day's key, on the phone only. Without the documents folder of the phone
// (the tests'), the notes live while the app does.

beforeEach(() => forgetNotes());

test("stars, après-ski and drinks are kept for the day, and the line says where", async () => {
  await render(<SkiDayNotes dayKey="k1" />);
  expect(screen.queryByRole("header", { name: "Rating and après-ski" })).toBeNull();
  expect(
    screen.getByText("Only on this phone: nobody else sees it."),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("day-rating-4"));
  await fireEvent.press(screen.getByTestId("apres-yes"));
  await fireEvent.press(screen.getByTestId("drink-mulled_wine-more"));
  await fireEvent.press(screen.getByTestId("drink-mulled_wine-more"));
  expect(screen.getByTestId("drink-mulled_wine-count")).toHaveTextContent("2");
  expect(loadNotes("k1")).toEqual({
    rating: 4,
    apres: true,
    drinks: { mulled_wine: 2 },
  });
  expect(loadNotes("k2").rating).toBeNull();
  // The same star again takes the rating away.
  await fireEvent.press(screen.getByTestId("day-rating-4"));
  expect(loadNotes("k1").rating).toBeNull();
});

test("in a day opened from «Days»: under its title", async () => {
  await render(<SkiDayNotes dayKey="k1" titled />);
  expect(
    screen.getByRole("header", { name: "Rating and après-ski" }),
  ).toBeOnTheScreen();
});
