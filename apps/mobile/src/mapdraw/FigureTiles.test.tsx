import { fireEvent, render, screen } from "@testing-library/react-native";

import { HIDDEN_SHAPES, PROPOSED_SHAPES } from "../route/proposedShapes";
import { SAMPLE_PICTURES } from "../route/samplePictures";
import { FigureTiles } from "./FigureTiles";
import { NO_TILE } from "./resultFigure";

// The row of figures (TASK-281, TASK-286): the same tiles on the map of
// «Draw on the map» and under the route drawn.

const LEAF = SAMPLE_PICTURES.find((sample) => sample.id === "leaf")!;

test("the shapes, then the pictures; the figure there is marked", async () => {
  const onChoose = jest.fn();
  await render(
    <FigureTiles chosen={{ shape: null, sample: "leaf" }} onChoose={onChoose} />,
  );
  expect(screen.getAllByRole("button")).toHaveLength(
    PROPOSED_SHAPES.length + SAMPLE_PICTURES.length,
  );
  expect(screen.queryByText("+ photo")).toBeNull();
  expect(screen.getByRole("button", { name: "Leaf" })).toBeSelected();
  expect(screen.getByRole("button", { name: "heart" })).not.toBeSelected();

  await fireEvent.press(screen.getByRole("button", { name: "dog head" }));
  expect(onChoose).toHaveBeenLastCalledWith({ kind: "shape", shape: "dog_head" });
  await fireEvent.press(screen.getByRole("button", { name: "Leaf" }));
  expect(onChoose).toHaveBeenLastCalledWith({ kind: "picture", sample: LEAF });
});

test("on the water only the shapes", async () => {
  await render(<FigureTiles chosen={NO_TILE} onChoose={jest.fn()} pictures={false} />);
  expect(screen.getAllByRole("button")).toHaveLength(PROPOSED_SHAPES.length);
  expect(screen.queryByRole("button", { name: "Leaf" })).toBeNull();
});

test("«+ photo» first on the map, waiting while a photo is traced", async () => {
  const onPhoto = jest.fn();
  const { rerender } = await render(
    <FigureTiles chosen={NO_TILE} onChoose={jest.fn()} onPhoto={onPhoto} />,
  );
  expect(screen.getAllByRole("button")[0]).toHaveTextContent("+ photo");
  await fireEvent.press(screen.getByText("+ photo"));
  expect(onPhoto).toHaveBeenCalledTimes(1);

  await rerender(
    <FigureTiles chosen={NO_TILE} onChoose={jest.fn()} onPhoto={onPhoto} photoBusy />,
  );
  await fireEvent.press(screen.getByText("+ photo"));
  expect(onPhoto).toHaveBeenCalledTimes(1);
});

// TASK-444: the shapes by their outlines, as in the grid of «Draw».
test("every shape is shown by its outline, none by an emoji", async () => {
  await render(<FigureTiles chosen={NO_TILE} onChoose={jest.fn()} />);
  for (const shape of PROPOSED_SHAPES) {
    expect(
      screen.getByTestId(`shape-glyph-${shape}`, { includeHiddenElements: true }),
    ).toBeOnTheScreen();
  }
  expect(screen.queryByText(/\p{Extended_Pictographic}/u)).toBeNull();
});

test("a sport's own shapes only, when it has them (TASK-414)", async () => {
  const onChoose = jest.fn();
  await render(
    <FigureTiles
      chosen={{ shape: "heart", sample: null }}
      onChoose={onChoose}
      pictures={false}
      shapes={["circle", "heart", "star", "moon"]}
    />,
  );
  expect(
    screen.getAllByRole("button").map((tile) => tile.props.accessibilityLabel),
  ).toEqual(["circle", "heart", "star", "moon"]);
  expect(screen.getByRole("button", { name: "heart" })).toBeSelected();
  expect(screen.queryByRole("button", { name: "horse" })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "moon" }));
  expect(onChoose).toHaveBeenLastCalledWith({ kind: "shape", shape: "moon" });
});

// TASK-551 (ADR-0434): the fox, the medal and the bell are no longer proposed.
test("a shape no longer proposed is no tile, but the one drawn stays marked", async () => {
  await render(<FigureTiles chosen={NO_TILE} onChoose={jest.fn()} pictures={false} />);
  for (const shape of HIDDEN_SHAPES) {
    expect(
      screen.queryByTestId(`shape-glyph-${shape}`, { includeHiddenElements: true }),
    ).toBeNull();
  }
  await render(
    <FigureTiles
      chosen={{ shape: "medal", sample: null }}
      onChoose={jest.fn()}
      pictures={false}
    />,
  );
  expect(screen.getAllByRole("button")).toHaveLength(PROPOSED_SHAPES.length + 1);
  expect(screen.getByRole("button", { name: "medal" })).toBeSelected();
});
