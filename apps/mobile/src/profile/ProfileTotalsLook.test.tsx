/**
 * A profile's totals in the black-and-yellow look (TASK-666 part E,
 * ADR-0485): each number bold under its name, in today's boxes, said as
 * today, and never cut: a long number in a large text shrinks. Off, the
 * totals are as they were: `ProfileStats.test.tsx` holds.
 */
import { render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color, fontSize, fontWeight } from "../theme/tokens";
import { ProfileStats } from "./ProfileStats";
import { LookTotal } from "./ProfileTotalsLook";

// The look on when the file is read, so the tokens are the look's; a test
// turns it off for what asks the switch while it draws.
jest.mock("../theme/blackYellow", () => {
  const look = { on: true };
  return {
    get BLACK_YELLOW_ON() {
      return look.on;
    },
    turnLook(on: boolean) {
      look.on = on;
    },
  };
});

const { turnLook } = jest.requireMock<{ turnLook: (on: boolean) => void }>(
  "../theme/blackYellow",
);

const TOTALS = { distance_m: 42_340, climb_m: 815, reactions: 27 };
/** Twelve thousand kilometres, and as much to climb and to like. */
const LONG = { distance_m: 12_345_000, climb_m: 345_678, reactions: 1_234_567 };

beforeEach(() => {
  turnLook(true);
});

test("the three totals are said as they were: the distance, the climb, the likes", async () => {
  await render(<ProfileStats totals={TOTALS} />);
  const stats = within(screen.getByTestId("profile-stats"));
  expect(stats.getByLabelText("Distance, 42.3 km")).toBeOnTheScreen();
  expect(stats.getByLabelText("Elev. gain, 815 m")).toBeOnTheScreen();
  expect(stats.getByLabelText("Likes, 27")).toBeOnTheScreen();
});

test("each number is bold, under its name", async () => {
  await render(<ProfileStats totals={TOTALS} />);
  const box = screen.getByLabelText("Distance, 42.3 km");
  const name = within(box).getByText("Distance");
  const number = within(box).getByText("42.3 km");
  expect(box.children.indexOf(name)).toBe(0);
  expect(box.children.indexOf(number)).toBe(1);
  expect(name).toHaveStyle({ color: color.textMuted, fontSize: fontSize.small });
  expect(number).toHaveStyle({
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  });
  // The unit small and quiet after it, as it was.
  expect(within(box).getByText("km")).toHaveStyle({
    color: color.textMuted,
    fontSize: fontSize.body,
    fontWeight: fontWeight.regular,
  });
});

test("the boxes are today's: three as wide as each other, on the card's ground", async () => {
  await render(<ProfileStats totals={TOTALS} />);
  for (const said of ["Distance, 42.3 km", "Elev. gain, 815 m", "Likes, 27"]) {
    expect(screen.getByLabelText(said)).toHaveStyle({
      flex: 1,
      alignItems: "center",
      backgroundColor: color.surface,
    });
  }
});

test("a long number in a large text is not cut: it shrinks as far as it needs", async () => {
  await render(<ProfileStats totals={LONG} />);
  for (const [said, name, number] of [
    ["Distance, 12345 km", "Distance", "12345 km"],
    ["Elev. gain, 345678 m", "Elev. gain", "345678 m"],
    ["Likes, 1234567", "Likes", "1234567"],
  ] as const) {
    const box = screen.getByLabelText(said);
    // The whole number is written, with its unit.
    for (const line of [within(box).getByText(name), within(box).getByText(number)]) {
      // One line that shrinks to its box, with no floor to stop at and be
      // cut after, and that the phone's text size may enlarge.
      expect(line.props.numberOfLines).toBe(1);
      expect(line.props.adjustsFontSizeToFit).toBe(true);
      expect(line.props.minimumFontScale).toBeUndefined();
      expect(line.props.allowFontScaling).not.toBe(false);
      // No fixed line, which no shrunk text fits (TASK-474).
      expect(StyleSheet.flatten(line.props.style).lineHeight).toBeUndefined();
    }
    // Nor a fixed height: a larger text makes the box taller.
    const { height, maxHeight } = StyleSheet.flatten(box.props.style);
    expect(height).toBeUndefined();
    expect(maxHeight).toBeUndefined();
  }
});

test("a total without a unit is its number alone", async () => {
  await render(<LookTotal label="Likes" value="27" />);
  const box = screen.getByLabelText("Likes, 27");
  expect(within(box).getByText("27")).toBeOnTheScreen();
  expect(box.children).toHaveLength(2);
});

test("with the look off the number is light, over its name, as it was", async () => {
  turnLook(false);
  await render(<ProfileStats totals={TOTALS} />);
  const box = screen.getByLabelText("Distance, 42.3 km");
  const number = within(box).getByText("42.3 km");
  expect(box.children.indexOf(number)).toBe(0);
  expect(box.children.indexOf(within(box).getByText("Distance"))).toBe(1);
  expect(number).toHaveStyle({ fontWeight: fontWeight.light });
});
