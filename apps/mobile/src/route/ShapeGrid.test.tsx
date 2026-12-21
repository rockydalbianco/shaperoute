import { fireEvent, render, screen } from "@testing-library/react-native";

import { HIDDEN_SHAPES, PROPOSED_SHAPES } from "./proposedShapes";
import { gridShapes, ShapeGrid, SHOWN_CLOSED } from "./ShapeGrid";

jest.mock("../haptics/haptics", () => ({ selectionFeel: jest.fn() }));

test("closed: two rows, seven shapes and «See all»; nothing cut at the edge", async () => {
  await render(<ShapeGrid chosen={null} onPick={() => {}} />);
  expect(screen.getByTestId("shape-grid")).not.toHaveProp("horizontal", true);
  // Seven shapes and «See all».
  expect(screen.getAllByRole("button")).toHaveLength(SHOWN_CLOSED + 1);
  expect(
    screen.getByRole("button", { name: `See all ${PROPOSED_SHAPES.length} shapes` }),
  ).toBeOnTheScreen();
});

test("«See all» opens every shape, «Show fewer» closes", async () => {
  await render(<ShapeGrid chosen={null} onPick={() => {}} />);
  await fireEvent.press(screen.getByTestId("shape-grid-more"));
  expect(screen.getAllByRole("button")).toHaveLength(PROPOSED_SHAPES.length + 1);
  expect(screen.getByRole("button", { name: "Show fewer shapes" })).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("shape-grid-more"));
  expect(screen.getAllByRole("button")).toHaveLength(SHOWN_CLOSED + 1);
});

test("a tile writes the name the runner reads, and is felt", async () => {
  const onPick = jest.fn();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { selectionFeel } = require("../haptics/haptics") as {
    selectionFeel: jest.Mock;
  };
  await render(<ShapeGrid chosen={null} onPick={onPick} />);
  await fireEvent.press(screen.getByRole("button", { name: "heart" }));
  expect(onPick).toHaveBeenCalledWith("heart");
  expect(selectionFeel).toHaveBeenCalledTimes(1);
});

test("the shape chosen is always in sight, closed too", () => {
  const first = PROPOSED_SHAPES.slice(0, SHOWN_CLOSED);
  expect(gridShapes(null, false)).toEqual(first);
  expect(gridShapes(first[2], false)).toEqual(first);
  const last = PROPOSED_SHAPES[PROPOSED_SHAPES.length - 1];
  const shown = gridShapes(last, false);
  expect(shown).toHaveLength(SHOWN_CLOSED);
  expect(shown[SHOWN_CLOSED - 1]).toBe(last);
  expect(gridShapes(null, true)).toEqual([...PROPOSED_SHAPES]);
});

test("the chosen tile says so", async () => {
  await render(<ShapeGrid chosen="star" onPick={() => {}} />);
  expect(screen.getByRole("button", { name: "star" })).toBeSelected();
  expect(screen.getByRole("button", { name: "heart" })).not.toBeSelected();
});

// TASK-444: a horse was an emoji in colours beside a white circle.
test("every shape is shown by its outline, none by an emoji", async () => {
  await render(<ShapeGrid chosen={null} onPick={() => {}} />);
  await fireEvent.press(screen.getByTestId("shape-grid-more"));
  for (const shape of PROPOSED_SHAPES) {
    expect(
      screen.getByTestId(`shape-glyph-${shape}`, { includeHiddenElements: true }),
    ).toBeOnTheScreen();
  }
  expect(screen.queryByText(/\p{Extended_Pictographic}/u)).toBeNull();
});

// TASK-551 (ADR-0434): the fox, the medal and the bell are no longer proposed.
test("a shape no longer proposed is not in the grid, open either", async () => {
  await render(<ShapeGrid chosen={null} onPick={() => {}} />);
  await fireEvent.press(screen.getByTestId("shape-grid-more"));
  for (const shape of HIDDEN_SHAPES) {
    expect(
      screen.queryByTestId(`shape-glyph-${shape}`, { includeHiddenElements: true }),
    ).toBeNull();
  }
});

test("a shape no longer proposed, already chosen, stays in sight and marked", async () => {
  await render(<ShapeGrid chosen="bell" onPick={() => {}} />);
  expect(screen.getAllByRole("button")).toHaveLength(SHOWN_CLOSED + 1);
  expect(screen.getByRole("button", { name: "bell" })).toBeSelected();
  await fireEvent.press(screen.getByTestId("shape-grid-more"));
  expect(screen.getAllByRole("button")).toHaveLength(PROPOSED_SHAPES.length + 2);
  expect(screen.getByRole("button", { name: "bell" })).toBeSelected();
});
