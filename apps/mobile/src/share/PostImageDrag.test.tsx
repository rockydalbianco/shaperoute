import type { LatLon } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { PostImage } from "./PostImage";
import { POST_RESULTS, type PostRun } from "./postRun";
import type { Sticker } from "./stickers";

// An emoji dragged on the poster moves alone while the finger is on it,
// and the editor hears where it ended once (TASK-538, O17).

function north(metres: number): LatLon[] {
  return Array.from({ length: metres / 50 + 1 }, (_, i): LatLon => [
    46.07 + (i * 50) / 111_195,
    11.12,
  ]);
}

const RUN: PostRun = {
  key: "run-1",
  title: "Heart in Trento",
  track: north(5200),
  distanceM: 5200,
  durationMs: (28 * 60 + 10) * 1000,
};
const FIRE: Sticker = { id: 1, emoji: "🔥", x: 0.5, y: 0.5 };
const WIDTH = 300;

async function poster(onMove: jest.Mock, onRemove: jest.Mock = jest.fn()) {
  await render(
    <PostImage
      run={RUN}
      shown={POST_RESULTS}
      stickers={[FIRE]}
      width={WIDTH}
      onMoveSticker={onMove}
      onRemoveSticker={onRemove}
    />,
  );
  return screen.getByTestId("post-sticker");
}

const left = () =>
  StyleSheet.flatten(screen.getByTestId("post-sticker").props.style).left;

test("the emoji follows the finger, and the editor hears only where it ends", async () => {
  const onMove = jest.fn();
  const sticker = await poster(onMove);
  const before = left();
  await fireEvent(sticker, "responderGrant", {
    nativeEvent: { pageX: 100, pageY: 100 },
  });
  await fireEvent(sticker, "responderMove", {
    nativeEvent: { pageX: 130, pageY: 100 },
  });
  await fireEvent(sticker, "responderMove", {
    nativeEvent: { pageX: 160, pageY: 100 },
  });
  expect(left()).toBeCloseTo(before + 60, 5);
  expect(onMove).not.toHaveBeenCalled();
  await fireEvent(sticker, "responderRelease", {
    nativeEvent: { pageX: 160, pageY: 100 },
  });
  expect(onMove).toHaveBeenCalledTimes(1);
  expect(onMove.mock.calls[0][0]).toBe(FIRE.id);
  expect(onMove.mock.calls[0][1]).toBeCloseTo(0.5 + 60 / WIDTH, 5);
  expect(onMove.mock.calls[0][2]).toBeCloseTo(0.5, 5);
});

test("a tap still takes it off, and moves nothing", async () => {
  const onMove = jest.fn();
  const onRemove = jest.fn();
  const sticker = await poster(onMove, onRemove);
  await fireEvent(sticker, "responderGrant", {
    nativeEvent: { pageX: 100, pageY: 100 },
  });
  await fireEvent(sticker, "responderRelease", {
    nativeEvent: { pageX: 101, pageY: 100 },
  });
  expect(onRemove).toHaveBeenCalledWith(FIRE.id);
  expect(onMove).not.toHaveBeenCalled();
});

test("taken by the system mid-drag, it stays where the finger left it", async () => {
  const onMove = jest.fn();
  const sticker = await poster(onMove);
  await fireEvent(sticker, "responderGrant", {
    nativeEvent: { pageX: 100, pageY: 100 },
  });
  await fireEvent(sticker, "responderMove", {
    nativeEvent: { pageX: 100, pageY: 160 },
  });
  await fireEvent(sticker, "responderTerminate");
  expect(onMove).toHaveBeenCalledTimes(1);
  expect(onMove.mock.calls[0][2]).toBeGreaterThan(0.5);
});
