/**
 * The heart rate at the end of a swim in a pool in the pool's turquoise
 * (TASK-523 part G3, ADR-0417, the sketch approved on 2026-12-02): a card
 * with the heart in a square of the colour, each zone a bar of its time in
 * the colour, the longest the whole width; without a colour (the end of a
 * workout) the lines of before.
 */
import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color } from "../theme/tokens";
import { PoolHeartLines } from "./PoolHeartLines";
import type { PoolHeartState } from "./usePoolHeart";

jest.mock("../ui/useReduceMotion", () => ({ useReduceMotion: () => true }));

const HIDDEN = { includeHiddenElements: true };
const POOL = color.sport.pool;

const HEART: PoolHeartState = {
  kind: "heart",
  heart: { avgBpm: 132, maxBpm: 170, zoneS: [130, 580, 725, 240, 0] },
};

function scaleOf(testID: string): number {
  const bar = screen.getByTestId(testID, HIDDEN);
  const transform = StyleSheet.flatten(bar.props.style).transform as {
    scaleX?: number;
  }[];
  return Number(transform.find((part) => "scaleX" in part)?.scaleX);
}

test("each zone is a bar in the colour, as long as its time of the longest", async () => {
  await render(<PoolHeartLines state={HEART} onAdd={() => {}} colour={POOL} />);
  for (const zone of [1, 2, 3, 4, 5]) {
    const bar = screen.getByTestId(`pool-zone-${zone}-bar`, HIDDEN);
    expect(StyleSheet.flatten(bar.props.style).backgroundColor).toBe(POOL);
  }
  expect(scaleOf("pool-zone-3-bar")).toBe(1);
  expect(scaleOf("pool-zone-2-bar")).toBeCloseTo(580 / 725);
  expect(scaleOf("pool-zone-5-bar")).toBe(0);
});

test("the colour is never the only sign: names and times stay, read once", async () => {
  await render(<PoolHeartLines state={HEART} onAdd={() => {}} colour={POOL} />);
  const zone = screen.getByTestId("pool-zone-3");
  expect(zone).toHaveTextContent(/Zone 3 Tempo/);
  expect(zone).toHaveTextContent(/12:05/);
  expect(zone).toHaveProp("accessibilityLabel", "Zone 3 Tempo · 12:05");
  expect(screen.getByTestId("pool-heart-avg")).toHaveTextContent(
    "Avg heart rate: 132 bpm",
  );
  const square = screen.getByTestId("pool-heart-square", HIDDEN);
  expect(StyleSheet.flatten(square.props.style).backgroundColor).toBe(POOL);
  expect(screen.getByText("From your watch, via Apple Health")).toBeOnTheScreen();
});

test("without a colour, the lines of before and no bars (the gym)", async () => {
  await render(<PoolHeartLines state={HEART} onAdd={() => {}} />);
  expect(screen.getByTestId("pool-zone-3")).toHaveTextContent("Zone 3 Tempo · 12:05");
  expect(screen.queryByTestId("pool-zone-3-bar", HIDDEN)).toBeNull();
  expect(screen.queryByTestId("pool-heart-square", HIDDEN)).toBeNull();
});

test("without zones, only the average in the card", async () => {
  await render(
    <PoolHeartLines
      state={{ kind: "heart", heart: { avgBpm: 120, maxBpm: 150, zoneS: null } }}
      onAdd={() => {}}
      colour={POOL}
    />,
  );
  expect(screen.getByTestId("pool-heart-avg")).toBeOnTheScreen();
  expect(screen.queryByText("Time in zones")).toBeNull();
});
