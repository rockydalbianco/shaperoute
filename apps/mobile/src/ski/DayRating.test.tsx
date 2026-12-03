import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color } from "../theme/tokens";
import { DayRating, ratingLabel, starsText } from "./DayRating";

// «Rate the day» (TASK-549 part E): one to five stars.

test("the stars as text, and as the screen reader says them", () => {
  expect(starsText(4)).toBe("★★★★☆");
  expect(starsText(null)).toBe("");
  expect(ratingLabel(1)).toBe("1 star of 5");
  expect(ratingLabel(3)).toBe("3 stars of 5");
  expect(ratingLabel(null)).toBe("No rating");
});

test("the stars given in the colour, a touch tells the star", async () => {
  const onRate = jest.fn();
  await render(<DayRating rating={3} onRate={onRate} colour={color.sport.snow} />);
  expect(screen.getByRole("header", { name: "Rate the day" })).toBeOnTheScreen();
  expect(screen.getByTestId("day-rating-3")).toHaveTextContent("★");
  expect(screen.getByTestId("day-rating-4")).toHaveTextContent("☆");
  expect(StyleSheet.flatten(screen.getAllByText("☆")[0]!.props.style)).toMatchObject({
    color: color.textMuted,
  });
  expect(screen.getByTestId("day-rating-3").props.accessibilityState).toMatchObject({
    selected: true,
  });
  expect(StyleSheet.flatten(screen.getAllByText("★")[0]!.props.style)).toMatchObject({
    color: color.sport.snow,
  });
  await fireEvent.press(screen.getByLabelText("5 stars of 5"));
  expect(onRate).toHaveBeenCalledWith(5);
});

test("no rating: every star empty", async () => {
  await render(<DayRating rating={null} onRate={jest.fn()} />);
  for (const stars of [1, 2, 3, 4, 5]) {
    expect(screen.getByTestId(`day-rating-${stars}`)).toHaveTextContent("☆");
  }
});
