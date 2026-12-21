import { render, screen } from "@testing-library/react-native";

import { color, font, fontWeight } from "../theme/tokens";
import { STAT_SHRINK, StatBlock, type StatSize } from "./StatBlock";

// A number with its name (TASK-666 part B, ADR-0485).

const SIZES: readonly (readonly [
  StatSize,
  { fontSize: number; lineHeight: number },
])[] = [
  ["regular", font.heading],
  ["large", font.title],
  ["hero", font.display],
];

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
  "%s is one of the app's text styles, with the number's weight",
  async (size, style) => {
    await render(<StatBlock label="Time" value="47:52" size={size} />);
    expect(screen.getByText("47:52")).toHaveStyle({
      fontSize: style.fontSize,
      lineHeight: style.lineHeight,
      fontWeight: fontWeight.bold,
    });
  },
);

test("the sizes grow: a row's number, a card's, a page's", () => {
  const [regular, large, hero] = SIZES.map(([, style]) => style.fontSize);
  expect(large).toBeGreaterThan(regular);
  expect(hero).toBeGreaterThan(large);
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
  expect(STAT_SHRINK).toBeGreaterThan(0.5);
  expect(STAT_SHRINK).toBeLessThan(1);
});

test("screen readers are told the name and the number as one thing", async () => {
  await render(<StatBlock label="Distance" value="8.42 km" testID="stat" />);
  expect(screen.getByTestId("stat").props.accessible).toBe(true);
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
