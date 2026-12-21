import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { useState } from "react";

import type { RunNumbers } from "../screens/RunPanel";
import { saveLanguageChoice } from "../i18n/language";
import { runTileFaceOf } from "../theme/tokens";
import { RunTileEditor } from "./RunTileEditor";
import { RunTiles } from "./RunTiles";
import { defaultLayout, type TileLayout, type TileSport } from "./tiles";

// The tiles of «Data» (TASK-528, ADR-0424): held, they edit as the widgets
// of iOS; every change by touch has its VoiceOver action too.

const NUMBERS: RunNumbers = {
  km: "2.30",
  units: "km",
  ride: false,
  paddle: false,
  swim: false,
  average: "5:00",
  recent: "4:50",
  lastKm: "5:00",
  pace500: "–",
  pace100: "–",
  time: "11:30",
  climb: "12",
  energy: "161",
  toGo: null,
  eta: null,
};

const RUN: TileSport = { paddle: false, swim: false, energy: true };

let latest: TileLayout = defaultLayout(RUN);

function Page({ bpm = null }: { bpm?: number | null }) {
  const [layout, setLayout] = useState(defaultLayout(RUN));
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const change = (next: TileLayout) => {
    latest = next;
    setLayout(next);
  };
  return (
    <>
      {editing && (
        <RunTileEditor
          layout={layout}
          onChange={change}
          has={RUN}
          numbers={NUMBERS}
          selected={selected}
          onSelect={setSelected}
          onDone={() => setEditing(false)}
        />
      )}
      <RunTiles
        layout={layout}
        onChange={change}
        numbers={NUMBERS}
        bpm={bpm}
        editing={editing}
        onEdit={setEditing}
        selected={selected}
        onSelect={setSelected}
      />
    </>
  );
}

beforeEach(() => {
  latest = defaultLayout(RUN);
});

test("untouched: the numbers of before, read as before", async () => {
  await render(<Page />);
  expect(screen.getByLabelText("Distance: 2.30 km")).toBeOnTheScreen();
  expect(screen.getByText("kilometres")).toBeOnTheScreen();
  expect(screen.getByLabelText("Pace now: 4:50 /km")).toBeOnTheScreen();
  expect(screen.getByLabelText("Avg pace: 5:00 /km")).toBeOnTheScreen();
  expect(screen.getByLabelText("Calories: 161 kcal")).toBeOnTheScreen();
  // No route and no watch: those tiles wait, unseen.
  expect(screen.queryByTestId("run-tile-route")).toBeNull();
  expect(screen.queryByTestId("run-tile-heart")).toBeNull();
  // Each in its theme's colour, the calories in red.
  expect(screen.getByTestId("run-tile-distance")).toHaveStyle({
    backgroundColor: runTileFaceOf("violet").fill,
  });
  expect(screen.getByTestId("run-tile-calories")).toHaveStyle({
    backgroundColor: runTileFaceOf("red").fill,
  });
});

test("the distance tile says kilometres in the app's language", async () => {
  saveLanguageChoice("it");
  try {
    await render(<Page />);
    expect(screen.getByText("chilometri")).toBeOnTheScreen();
  } finally {
    saveLanguageChoice("phone");
  }
});

test("with a watch, the heart rate tile", async () => {
  await render(<Page bpm={142} />);
  expect(screen.getByLabelText("Heart rate: 142 bpm")).toBeOnTheScreen();
});

test("held, the tiles edit: theme, size, colour, remove, add, done", async () => {
  await render(<Page />);
  await fireEvent(screen.getByTestId("run-tile-time"), "longPress");
  const editor = screen.getByTestId("run-tile-editor");
  // The tile held is the one chosen.
  expect(within(editor).getByTestId("run-tile-chosen")).toHaveTextContent(/Time/);

  await fireEvent.press(screen.getByTestId("run-tile-size-large"));
  expect(latest.tiles.find((tile) => tile.kind === "time")?.size).toBe("large");

  await fireEvent.press(screen.getByTestId("run-tile-swatch-mint"));
  expect(latest.tiles.find((tile) => tile.kind === "time")?.swatch).toBe("mint");

  await fireEvent.press(screen.getByTestId("run-tiles-theme-ocean"));
  expect(latest.theme).toBe("ocean");

  // The «−» is for the finger: VoiceOver has «Remove» among the actions.
  await fireEvent.press(
    screen.getByTestId("run-tile-remove-climb", { includeHiddenElements: true }),
  );
  expect(latest.tiles.map((tile) => tile.kind)).not.toContain("climb");
  await fireEvent.press(screen.getByLabelText("Add Elev. gain"));
  expect(latest.tiles.at(-1)?.kind).toBe("climb");

  await fireEvent.press(screen.getByTestId("run-tiles-done"));
  expect(screen.queryByTestId("run-tile-editor")).toBeNull();
  expect(
    screen.queryByTestId("run-tile-remove-time", { includeHiddenElements: true }),
  ).toBeNull();
});

test("the finger lifted after the hold leaves the tile chosen", async () => {
  await render(<Page />);
  const time = screen.getByTestId("run-tile-time");
  await fireEvent(time, "pressIn");
  await fireEvent(time, "longPress");
  // Some phones send the lift as a press: it is not a second tap.
  await fireEvent.press(screen.getByTestId("run-tile-time"));
  expect(screen.getByTestId("run-tile-chosen")).toHaveTextContent(/Time/);
  // A real tap after it does let it go.
  await fireEvent(screen.getByTestId("run-tile-time"), "pressIn");
  await fireEvent.press(screen.getByTestId("run-tile-time"));
  expect(screen.queryByTestId("run-tile-chosen")).toBeNull();
});

test("editing, the tiles with no number now are there to move or remove", async () => {
  await render(<Page />);
  await fireEvent(screen.getByTestId("run-tile-time"), "longPress");
  expect(screen.getByLabelText("Heart rate: nothing yet")).toBeOnTheScreen();
});

test("VoiceOver: the same changes as actions", async () => {
  await render(<Page />);
  const time = screen.getByTestId("run-tile-time");
  await act(() =>
    time.props.onAccessibilityAction({ nativeEvent: { actionName: "longpress" } }),
  );
  expect(screen.getByTestId("run-tile-editor")).toBeOnTheScreen();
  const before = latest.tiles.findIndex((tile) => tile.kind === "time");
  const editing = screen.getByTestId("run-tile-time");
  await act(() =>
    editing.props.onAccessibilityAction({ nativeEvent: { actionName: "earlier" } }),
  );
  expect(latest.tiles.findIndex((tile) => tile.kind === "time")).toBe(before - 1);
  await act(() =>
    screen
      .getByTestId("run-tile-time")
      .props.onAccessibilityAction({ nativeEvent: { actionName: "size" } }),
  );
  expect(latest.tiles.find((tile) => tile.kind === "time")?.size).toBe("medium");
  await act(() =>
    screen
      .getByTestId("run-tile-time")
      .props.onAccessibilityAction({ nativeEvent: { actionName: "remove" } }),
  );
  expect(latest.tiles.map((tile) => tile.kind)).not.toContain("time");
});
