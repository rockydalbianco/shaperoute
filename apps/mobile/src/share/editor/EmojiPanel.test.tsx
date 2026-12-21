import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color } from "../../theme/tokens";
import { EmojiPanel } from "./EmojiPanel";

// The poster's emoji (TASK-540, O26): each in a box that shows on the
// panel, raised from its colour with an edge, not floating on it.

test("each emoji sits in a box that shows on the panel", async () => {
  await render(<EmojiPanel count={0} onAdd={jest.fn()} />);
  const box = StyleSheet.flatten(screen.getByTestId("share-emoji-0").props.style);
  expect(box.backgroundColor).toBe(color.surfaceRaised);
  expect(box.borderColor).toBe(color.border);
  expect(box.borderWidth).toBe(1);
});

test("a box touched adds its emoji", async () => {
  const onAdd = jest.fn();
  await render(<EmojiPanel count={0} onAdd={onAdd} />);
  await fireEvent.press(screen.getByTestId("share-emoji-0"));
  expect(onAdd).toHaveBeenCalledTimes(1);
});
