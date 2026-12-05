import { fireEvent, render, screen } from "@testing-library/react-native";

import type { Guide, GuideState } from "./guide";
import { DrawOnMap } from "./DrawOnMap";
import { GuideControls } from "./GuideControls";

// «Trace a photo» under the map of «Draw on the map» (TASK-347 part E3).

const GUIDE: Guide = {
  uri: "data:image/jpeg;base64,AAAA",
  aspect: 1.5,
  centre: [46.07, 11.12],
  widthM: 1500,
  opacity: 0.5,
  adjusting: true,
};

function state(more: Partial<GuideState> = {}): GuideState {
  return {
    guide: null,
    choose: jest.fn(),
    adjust: jest.fn(),
    show: jest.fn(),
    remove: jest.fn(),
    failed: false,
    ...more,
  };
}

test("without a photo: «Trace a photo», saying it stays on the phone", async () => {
  const guide = state();
  await render(<GuideControls {...guide} />);
  const choose = screen.getByRole("button", { name: "Trace a photo" });
  expect(choose.props.accessibilityHint).toBe("The photo stays on your phone.");
  await fireEvent.press(choose);
  expect(guide.choose).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Remove photo")).toBeNull();
});

test("a photo that does not open says so", async () => {
  await render(<GuideControls {...state({ failed: true })} />);
  expect(screen.getByText("That photo could not be opened.")).toBeTruthy();
});

test("placing the photo: «Done», how the fingers move it, «Remove photo»", async () => {
  const guide = state({ guide: GUIDE });
  await render(<GuideControls {...guide} />);
  expect(screen.getByText("One finger drags the photo, two resize it.")).toBeTruthy();
  const done = screen.getByRole("button", { name: "Done" });
  expect(done.props.accessibilityState).toMatchObject({ selected: true });
  await fireEvent.press(done);
  expect(guide.adjust).toHaveBeenCalledWith(false);
  await fireEvent.press(screen.getByRole("button", { name: "Remove photo" }));
  expect(guide.remove).toHaveBeenCalledTimes(1);
});

test("placed: «Move the photo» takes the fingers back to it", async () => {
  const guide = state({ guide: { ...GUIDE, adjusting: false } });
  await render(<GuideControls {...guide} />);
  expect(
    screen.getByText("Trace the photo with Draw or Line. It stays on your phone."),
  ).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Move the photo" }));
  expect(guide.adjust).toHaveBeenCalledWith(true);
});

test("«Faint | Medium | Strong» says how much of the photo shows", async () => {
  const guide = state({ guide: GUIDE });
  await render(<GuideControls {...guide} />);
  expect(screen.getByRole("button", { name: "Medium" })).toBeSelected();
  await fireEvent.press(screen.getByRole("button", { name: "Faint" }));
  expect(guide.show).toHaveBeenCalledWith(0.3);
  await fireEvent.press(screen.getByRole("button", { name: "Strong" }));
  expect(guide.show).toHaveBeenCalledWith(0.75);
});

function panel(guide: GuideState | undefined, onDraw: (() => void) | null) {
  return (
    <DrawOnMap
      mode="draw"
      onMode={jest.fn()}
      placed={null}
      onPick={jest.fn()}
      onSample={jest.fn()}
      photo={{ status: "none" }}
      onPhoto={jest.fn()}
      onUndo={jest.fn()}
      canUndo={false}
      onRedo={jest.fn()}
      canRedo={false}
      onClear={jest.fn()}
      distanceM={5000}
      problem={null}
      onDraw={onDraw}
      guide={guide}
    />
  );
}

test("under the map of «Draw on the map», only when given", async () => {
  const { rerender } = await render(panel(undefined, null));
  expect(screen.queryByTestId("map-guide")).toBeNull();
  await rerender(panel(state(), null));
  expect(screen.getByTestId("map-guide")).toBeTruthy();
});

test("«Draw route» takes the photo away first: it is never sent", async () => {
  const order: string[] = [];
  const guide = state({
    guide: { ...GUIDE, adjusting: false },
    remove: jest.fn(() => order.push("remove")),
  });
  await render(panel(guide, () => order.push("draw")));
  await fireEvent.press(screen.getByText("Draw route"));
  expect(order).toEqual(["remove", "draw"]);
});
