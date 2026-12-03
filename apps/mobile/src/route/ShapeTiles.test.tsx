import { fireEvent, render, screen } from "@testing-library/react-native";
import { ScrollView } from "react-native";

import { HIDDEN_SHAPES, PROPOSED_SHAPES } from "./proposedShapes";
import { ShapeTiles } from "./ShapeTiles";

test("every shape is a tile, in one row that slides sideways", async () => {
  await render(<ShapeTiles chosen={null} onPick={() => {}} />);
  expect(screen.getByTestId("shape-tiles")).toHaveProp("horizontal", true);
  expect(screen.getAllByRole("button")).toHaveLength(PROPOSED_SHAPES.length);
  expect(screen.getByRole("button", { name: "pumpkin" })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "christmas tree" })).toBeOnTheScreen();
});

test("a tile writes the name the runner reads", async () => {
  const onPick = jest.fn();
  await render(<ShapeTiles chosen={null} onPick={onPick} />);
  await fireEvent.press(screen.getByRole("button", { name: "christmas tree" }));
  expect(onPick).toHaveBeenCalledWith("christmas tree");
});

test("a shape chosen in the field brings its tile into view", async () => {
  const scrollTo = jest
    .spyOn(ScrollView.prototype, "scrollTo")
    .mockImplementation(() => {});
  const { rerender } = await render(<ShapeTiles chosen={null} onPick={() => {}} />);
  await fireEvent(screen.getByRole("button", { name: "pumpkin" }), "layout", {
    nativeEvent: { layout: { x: 1100, y: 0, width: 88, height: 88 } },
  });
  await rerender(<ShapeTiles chosen="pumpkin" onPick={() => {}} />);
  expect(scrollTo).toHaveBeenCalledWith({ x: 1092, animated: true });
  scrollTo.mockRestore();
});

// TASK-444: the shapes by their outlines, as in the grid of «Draw».
test("every shape is shown by its outline, none by an emoji", async () => {
  await render(<ShapeTiles chosen={null} onPick={() => {}} />);
  for (const shape of PROPOSED_SHAPES) {
    expect(
      screen.getByTestId(`shape-glyph-${shape}`, { includeHiddenElements: true }),
    ).toBeOnTheScreen();
  }
  expect(screen.queryByText(/\p{Extended_Pictographic}/u)).toBeNull();
});

// TASK-551 (ADR-0434): the fox, the medal and the bell are no longer tiles.
test("a shape no longer proposed is no tile, but stays in sight while chosen", async () => {
  await render(<ShapeTiles chosen={null} onPick={() => {}} />);
  for (const shape of HIDDEN_SHAPES) {
    expect(
      screen.queryByTestId(`shape-glyph-${shape}`, { includeHiddenElements: true }),
    ).toBeNull();
  }
  await render(<ShapeTiles chosen="fox_head" onPick={() => {}} />);
  expect(screen.getAllByRole("button")).toHaveLength(PROPOSED_SHAPES.length + 1);
  expect(screen.getByRole("button", { name: "fox head" })).toBeSelected();
});
