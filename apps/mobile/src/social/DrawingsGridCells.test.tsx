import drawings from "@shaperoute/shared-types/fixtures/drawings.json";
import type { Drawing, DrawingsPage } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import type { AccountOutcome } from "../api/accounts";
import { DrawingsContext, type DrawingsDoor } from "./drawingsDoor";
import { DrawingsGrid } from "./DrawingsGrid";

// The cells of «Drawings» (TASK-503): «Show more» draws the new ones, not
// again the ones already there.

/** Called with the drawing's rotation each time a cell draws its line. */
const mockLine = jest.fn();

jest.mock("../activities/RunDrawing", () => {
  const actual = jest.requireActual("../activities/RunDrawing");
  return {
    ...actual,
    RunDrawing: (props: { rotationDeg: number }) => {
      mockLine(props.rotationDeg);
      return null;
    },
  };
});

const [HEART] = drawings.drawings as Drawing[];

/** The `n`th drawing, told apart by its rotation. */
function nth(n: number): Drawing {
  return { ...HEART, id: `drawing-${n}`, title: `Drawing ${n}`, rotation_deg: n };
}

function page(
  list: Drawing[],
  next: string | null = null,
): AccountOutcome<DrawingsPage> {
  return { kind: "ok", value: { drawings: list, next, total: 6 } };
}

function door(...pages: AccountOutcome<DrawingsPage>[]) {
  const open = jest.fn();
  const value: DrawingsDoor = {
    publicKeys: new Set(),
    refreshMine: () => {},
    choiceOf: async () => null,
    choose: async () => null,
    photosOf: () => [],
    keepPhotoOf: () => false,
    removePhotoOf: () => {},
    orderOf: () => null,
    keepOrderOf: () => false,
    photoSource: () => null,
    pageOf: async () => pages.shift() ?? null,
    opening: null,
    openProblem: null,
    open,
    opened: null,
    back: () => {},
    leave: () => {},
  };
  return { value, open };
}

test("«Show more» draws the new cells and leaves the others as they were", async () => {
  const { value, open } = door(
    page([nth(1), nth(2), nth(3)], "cursor-1"),
    page([nth(4), nth(5), nth(6)]),
  );
  await render(
    <DrawingsContext.Provider value={value}>
      <DrawingsGrid publicId="someone" own={false} />
    </DrawingsContext.Provider>,
  );
  expect(await screen.findAllByTestId("drawing-cell")).toHaveLength(3);
  mockLine.mockClear();
  await fireEvent.press(screen.getByRole("button", { name: "Show more" }));
  expect(await screen.findAllByTestId("drawing-cell")).toHaveLength(6);
  const drawnAgain = new Set(mockLine.mock.calls.map(([rotation]) => rotation));
  expect([...drawnAgain].sort()).toEqual([4, 5, 6]);
  // A cell of the first page still opens its own drawing.
  await fireEvent.press(
    screen.getByRole("button", { name: "Drawing 2, open on the map" }),
  );
  expect(open).toHaveBeenCalledWith(nth(2));
});
