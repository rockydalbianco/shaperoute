import type { LatLon } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { PostImage, STICKER_STEP } from "./PostImage";
import { POST_RESULTS, type PostRun } from "./postRun";
import type { Sticker } from "./stickers";

// VoiceOver cannot drag an emoji: its actions move it a step, and its
// double tap takes it off (TASK-541).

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

async function poster(
  sticker: Sticker,
  onMove: jest.Mock,
  onRemove: jest.Mock = jest.fn(),
) {
  await render(
    <PostImage
      run={RUN}
      shown={POST_RESULTS}
      stickers={[sticker]}
      width={300}
      onMoveSticker={onMove}
      onRemoveSticker={onRemove}
    />,
  );
  return screen.getByTestId("post-sticker");
}

const act = (actionName: string) => ({ nativeEvent: { actionName } });

test("the emoji offers «Remove» and the four moves", async () => {
  const sticker = await poster(FIRE, jest.fn());
  expect(sticker.props.accessibilityActions).toEqual([
    { name: "activate", label: "Remove 🔥" },
    { name: "up", label: "Move up" },
    { name: "down", label: "Move down" },
    { name: "left", label: "Move left" },
    { name: "right", label: "Move right" },
  ]);
});

test("each move takes the emoji a step that way", async () => {
  const onMove = jest.fn();
  const sticker = await poster(FIRE, onMove);
  await fireEvent(sticker, "accessibilityAction", act("right"));
  expect(onMove).toHaveBeenLastCalledWith(1, 0.5 + STICKER_STEP, 0.5);
  await fireEvent(sticker, "accessibilityAction", act("up"));
  expect(onMove).toHaveBeenLastCalledWith(1, 0.5, 0.5 - STICKER_STEP);
  await fireEvent(sticker, "accessibilityAction", act("left"));
  expect(onMove).toHaveBeenLastCalledWith(1, 0.5 - STICKER_STEP, 0.5);
  await fireEvent(sticker, "accessibilityAction", act("down"));
  expect(onMove).toHaveBeenLastCalledWith(1, 0.5, 0.5 + STICKER_STEP);
});

test("an emoji at the edge stays on the post", async () => {
  const onMove = jest.fn();
  const sticker = await poster({ ...FIRE, x: 0.99, y: 0.01 }, onMove);
  await fireEvent(sticker, "accessibilityAction", act("right"));
  expect(onMove).toHaveBeenLastCalledWith(1, 1, 0.01);
  await fireEvent(sticker, "accessibilityAction", act("up"));
  expect(onMove).toHaveBeenLastCalledWith(1, 0.99, 0);
});

test("the double tap still takes the emoji off", async () => {
  const onMove = jest.fn();
  const onRemove = jest.fn();
  const sticker = await poster(FIRE, onMove, onRemove);
  await fireEvent(sticker, "accessibilityAction", act("activate"));
  expect(onRemove).toHaveBeenCalledWith(1);
  expect(onMove).not.toHaveBeenCalled();
});
