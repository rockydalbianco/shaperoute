/**
 * The numbers of a post in the black-and-yellow look (TASK-666 part C1,
 * ADR-0485): with the look on, the card's boxes give way to each number
 * bold under its name. Off, `SummaryBoxes.test.tsx` holds as it was.
 */
import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color, font, fontWeight, space } from "../theme/tokens";
import type { PostRow } from "./postSections";
import { SummaryBoxes } from "./SummaryBoxes";
import { SummaryStats } from "./SummaryStats";

// The look on, for this file: the tokens, and the pieces that ask the switch.
jest.mock("../theme/blackYellow", () => ({ BLACK_YELLOW_ON: true }));

const THREE: PostRow[] = [
  { label: "Distance", value: "4.62 km" },
  { label: "Time", value: "9:05" },
  { label: "Avg speed", value: "30.5 km/h" },
];

const FOUR: PostRow[] = [
  { label: "Distance", value: "4.27 km" },
  { label: "Time", value: "24:16" },
  { label: "Avg pace", value: "5:41 /km" },
  { label: "Calories", value: "299 kcal", energy: true },
];

function valueStyle(value: string) {
  return StyleSheet.flatten(screen.getByText(value).props.style);
}

test("with the look on the boxes give way: no veil, each number under its name", async () => {
  await render(<SummaryBoxes rows={FOUR} />);
  for (const row of FOUR) {
    // One thing for a screen reader, as the boxes were: «Distance: 4.27 km».
    const block = screen.getByLabelText(`${row.label}: ${row.value}`);
    expect(StyleSheet.flatten(block.props.style).backgroundColor).toBeUndefined();
    expect(block).toHaveTextContent(row.label, { exact: false });
    expect(block).toHaveTextContent(row.value, { exact: false });
  }
  expect(screen.getByLabelText("Distance: 4.27 km")).toHaveTextContent(
    /Distance.*4\.27 km/,
  );
});

test("the numbers are bold, in the card's size, the names small and quiet", async () => {
  await render(<SummaryBoxes rows={THREE} />);
  for (const row of THREE) {
    expect(valueStyle(row.value)).toMatchObject({
      fontSize: font.cardTitle.fontSize,
      fontWeight: fontWeight.bold,
      fontVariant: ["tabular-nums"],
    });
    expect(screen.getByText(row.label)).toHaveStyle({
      fontSize: font.detail.fontSize,
      color: color.textMuted,
    });
  }
});

test("a row of four has its numbers as big as a row of three (TASK-474)", async () => {
  await render(<SummaryBoxes rows={THREE} />);
  const three = valueStyle("4.62 km");
  await render(<SummaryBoxes rows={FOUR} />);
  for (const row of FOUR) {
    const four = valueStyle(row.value);
    expect(four.fontSize).toBe(three.fontSize);
    // And none has the fixed line that made iOS draw them tiny.
    expect(four.lineHeight).toBeUndefined();
    expect(screen.getByText(row.value).props.adjustsFontSizeToFit).toBe(true);
    expect(screen.getByText(row.value).props.numberOfLines).toBe(1);
  }
});

test("the calories stay red, and only them (TASK-424 part C3)", async () => {
  await render(<SummaryBoxes rows={FOUR} />);
  expect(valueStyle("299 kcal").color).toBe(color.energy);
  for (const row of FOUR.filter((one) => one.energy !== true)) {
    expect(valueStyle(row.value).color).toBe(color.text);
  }
  // The red is a datum's colour: the look's yellow does not take it.
  expect(color.energy).not.toBe(color.section.feed);
});

test("the row stands where the boxes' row stood, its numbers as wide each", async () => {
  await render(<SummaryBoxes rows={FOUR} />);
  const row = screen.getByTestId("feed-summary");
  expect(row).toHaveStyle({
    flexDirection: "row",
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingBottom: space.md,
  });
  expect(row.children).toHaveLength(FOUR.length);
  for (const cell of row.children) {
    const style =
      typeof cell === "string" ? null : StyleSheet.flatten(cell.props.style);
    expect(style).toMatchObject({ flex: 1 });
  }
});

test("a post with nothing to count has no row", async () => {
  await render(<SummaryBoxes rows={[]} />);
  expect(screen.queryByTestId("feed-summary")).toBeNull();
});

test("the piece itself draws the same whoever asks for it", async () => {
  await render(<SummaryStats rows={THREE} />);
  expect(screen.getByTestId("feed-summary").children).toHaveLength(THREE.length);
  expect(screen.getByLabelText("Time: 9:05")).toBeOnTheScreen();
  expect(valueStyle("9:05").fontWeight).toBe(fontWeight.bold);
});
