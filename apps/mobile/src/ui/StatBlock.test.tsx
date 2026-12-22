import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color, font, fontWeight } from "../theme/tokens";
import { STAT_PAD, STAT_SHRINK, StatBlock, type StatSize } from "./StatBlock";

// A number with its name (TASK-666 parts B and C1, ADR-0485).

type TextStyle = { fontSize: number; lineHeight: number; letterSpacing: number };

const SIZES: readonly (readonly [StatSize, TextStyle])[] = [
  ["small", font.cardTitle],
  ["regular", font.heading],
  ["large", font.title],
  ["hero", font.display],
];

/** The line SF draws by itself, per point of size: 17.9 pt at 15 (TASK-474). */
const SF_LINE = 17.9 / 15;

function valueStyle(value: string) {
  return StyleSheet.flatten(screen.getByText(value).props.style);
}

test("the name is small and quiet, the number bold under it", async () => {
  await render(<StatBlock label="Distance" value="8.42 km" testID="stat" />);
  expect(screen.getByText("Distance")).toHaveStyle({
    fontSize: font.detail.fontSize,
    color: color.textMuted,
  });
  expect(screen.getByText("8.42 km")).toHaveStyle({
    fontSize: font.heading.fontSize,
    fontWeight: fontWeight.bold,
    color: color.text,
  });
  // The name first, the number after it: as they are read.
  expect(screen.getByTestId("stat")).toHaveTextContent(/Distance.*8\.42 km/);
});

test.each(SIZES)(
  "%s has the size and the tracking of one of the app's text styles, in bold",
  async (size, style) => {
    await render(<StatBlock label="Time" value="47:52" size={size} />);
    expect(screen.getByText("47:52")).toHaveStyle({
      fontSize: style.fontSize,
      letterSpacing: style.letterSpacing,
      fontWeight: fontWeight.bold,
    });
  },
);

test("the sizes grow: a card's row of four, a row, a card's number, a page's", () => {
  const sizes = SIZES.map(([, style]) => style.fontSize);
  for (let at = 1; at < sizes.length; at += 1) {
    expect(sizes[at]).toBeGreaterThan(sizes[at - 1]);
  }
});

test.each(SIZES)(
  "%s: a number that shrinks to fit has no fixed line height (TASK-474)",
  async (size) => {
    // A fixed line never fits a box a hair shorter than it: iOS then takes
    // the font down to its smallest, and the line stays as high.
    await render(<StatBlock label="Time" value="47:52" size={size} />);
    expect(screen.getByText("47:52").props.adjustsFontSizeToFit).toBe(true);
    expect(valueStyle("47:52").lineHeight).toBeUndefined();
  },
);

test("the two smaller numbers are as high as their text style's line was", async () => {
  await render(
    <>
      <StatBlock label="Pace" value="5:41 /km" size="small" />
      <StatBlock label="Time" value="47:52" size="regular" />
      <StatBlock label="Distance" value="8.42 km" size="hero" />
    </>,
  );
  expect(valueStyle("5:41 /km").paddingVertical).toBe(STAT_PAD);
  expect(valueStyle("47:52").paddingVertical).toBe(STAT_PAD);
  // The larger ones already fill their line: nothing is added.
  expect(valueStyle("8.42 km").paddingVertical).toBeUndefined();
  // The line SF draws, with the pads, is within a pixel of the old one.
  for (const style of [font.cardTitle, font.heading]) {
    const drawn = style.fontSize * SF_LINE + 2 * STAT_PAD;
    expect(Math.abs(drawn - style.lineHeight)).toBeLessThan(1 / 3);
  }
});

test("the figures are as wide as each other, so a row of numbers lines up", async () => {
  await render(<StatBlock label="Pace" value="5:41 /km" />);
  expect(screen.getByText("5:41 /km")).toHaveStyle({
    fontVariant: ["tabular-nums"],
  });
});

test("one line each: a number too long shrinks a little before it is cut", async () => {
  await render(<StatBlock label="Elevation gain" value="12,345 m" />);
  expect(screen.getByText("Elevation gain").props.numberOfLines).toBe(1);
  const number = screen.getByText("12,345 m");
  expect(number.props.numberOfLines).toBe(1);
  expect(number.props.adjustsFontSizeToFit).toBe(true);
  expect(number.props.minimumFontScale).toBe(STAT_SHRINK);
  expect(STAT_SHRINK).toBeLessThan(1);
  // The smallest number, shrunk, is never below its name.
  expect(font.cardTitle.fontSize * STAT_SHRINK).toBeGreaterThanOrEqual(
    font.detail.fontSize,
  );
});

test("a datum with a colour of its own keeps it: the calories' red", async () => {
  await render(
    <>
      <StatBlock label="Calories" value="280 kcal" colour={color.energy} />
      <StatBlock label="Distance" value="4.0 km" />
    </>,
  );
  expect(screen.getByText("280 kcal")).toHaveStyle({ color: color.energy });
  expect(screen.getByText("4.0 km")).toHaveStyle({ color: color.text });
  // The name stays quiet either way.
  expect(screen.getByText("Calories")).toHaveStyle({ color: color.textMuted });
});

test("a screen reader hears the name and the number as one thing", async () => {
  await render(<StatBlock label="Distance" value="8.42 km" testID="stat" />);
  const block = screen.getByTestId("stat");
  expect(block.props.accessible).toBe(true);
  expect(block.props.accessibilityLabel).toBe("Distance: 8.42 km");
  expect(screen.getByLabelText("Distance: 8.42 km")).toBeOnTheScreen();
});

test("it starts at its place's start, or sits in the middle when told", async () => {
  await render(
    <>
      <StatBlock label="Distance" value="8.42 km" testID="start" />
      <StatBlock label="Time" value="47:52" centred testID="middle" />
    </>,
  );
  expect(screen.getByTestId("start")).not.toHaveStyle({ alignItems: "center" });
  expect(screen.getByTestId("middle")).toHaveStyle({ alignItems: "center" });
});
