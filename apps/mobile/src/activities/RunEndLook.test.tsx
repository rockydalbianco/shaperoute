/**
 * The end of a run in the black-and-yellow look (TASK-666 part D,
 * ADR-0485): «Save» is the one thing to do there, so it is the look's
 * yellow pill; «Discard» is the red one, and asks before it throws the run
 * away. Off, the page is as it was: `RunEnd.test.tsx` and its sisters hold.
 */
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { color, paletteIn, tone } from "../theme/tokens";
import { pillColours } from "../ui/PillButton";
import { useGlassMode } from "../ui/useGlassMode";
import { ActivitiesContext, useActivitiesDoor } from "./activitiesDoor";
import { RunEnd } from "./RunEnd";

jest.mock("expo-file-system");

// The look on when the file is read; a test turns it off for what asks the
// switch while it draws.
jest.mock("../theme/blackYellow", () => {
  const look = { on: true };
  return {
    get BLACK_YELLOW_ON() {
      return look.on;
    },
    turnLook(on: boolean) {
      look.on = on;
    },
  };
});

jest.mock("../ui/useGlassMode", () => ({
  ...jest.requireActual("../ui/useGlassMode"),
  useGlassMode: jest.fn(),
}));

const { turnLook } = jest.requireMock<{ turnLook: (on: boolean) => void }>(
  "../theme/blackYellow",
);

// No glass: the faces below are the buttons' own.
beforeEach(() => {
  turnLook(true);
  jest.mocked(useGlassMode).mockReturnValue("solid");
});

/** The look's colours in the tone the tests run in. */
const LOOK = paletteIn(tone, true);
const YELLOW = pillColours("primary", LOOK);
const RED = pillColours("danger", LOOK);
const QUIET = pillColours("neutral", LOOK);

const face = (testID: string) =>
  StyleSheet.flatten(screen.getByTestId(testID).props.style);

function End({ onSave, onDiscard }: { onSave: () => boolean; onDiscard: () => void }) {
  const nothing = useActivitiesDoor();
  return (
    <ActivitiesContext.Provider value={{ ...nothing, signedIn: true }}>
      <RunEnd onSave={onSave} onDiscard={onDiscard} />
    </ActivitiesContext.Provider>
  );
}

async function show() {
  // «Save» that could not keep the run: the page stays, and nothing else of
  // the app is asked for.
  const onSave = jest.fn(() => false);
  const onDiscard = jest.fn();
  await render(<End onSave={onSave} onDiscard={onDiscard} />);
  return { onSave, onDiscard };
}

test("«Save» is the yellow pill, named as it was, and saves", async () => {
  const { onSave } = await show();
  expect(face("run-end-save")).toMatchObject({
    backgroundColor: YELLOW.fill,
    borderColor: YELLOW.edge,
  });
  expect(YELLOW.fill).toBe(color.accent);
  expect(screen.getByText("Save")).toHaveStyle({ color: YELLOW.ink });
  await fireEvent.press(screen.getByRole("button", { name: "Save to My activities" }));
  expect(onSave).toHaveBeenCalledTimes(1);
});

test("«Discard» is red words with no fill, beside the yellow", async () => {
  await show();
  const discard = face("run-end-discard");
  expect(discard.backgroundColor).toBeUndefined();
  expect(discard.borderColor).toBe(RED.edge);
  expect(screen.getByText("Discard")).toHaveStyle({ color: RED.ink });
  expect(RED.ink).toBe(color.error);
  // As wide each, the two share the row.
  expect(screen.getByTestId("run-end-discard-frame")).toHaveStyle({ flex: 1 });
  expect(screen.getByTestId("run-end-save-frame")).toHaveStyle({ flex: 1 });
});

test("«Discard» asks first: keeping is quiet, throwing away red, none yellow", async () => {
  const { onDiscard } = await show();
  await fireEvent.press(screen.getByRole("button", { name: "Discard" }));
  expect(onDiscard).not.toHaveBeenCalled();
  expect(screen.getByText("Discard this run? It will not be saved.")).toBeOnTheScreen();
  expect(screen.queryByTestId("run-end-save")).toBeNull();
  expect(face("run-end-keep")).toMatchObject({
    backgroundColor: QUIET.fill,
    borderColor: QUIET.edge,
  });
  expect(face("run-end-discard-sure").backgroundColor).toBeUndefined();
  expect(screen.getByText("Discard run")).toHaveStyle({ color: RED.ink });
  expect(QUIET.fill).not.toBe(color.accent);

  await fireEvent.press(screen.getByRole("button", { name: "Keep it" }));
  expect(onDiscard).not.toHaveBeenCalled();
  expect(screen.getByTestId("run-end-save")).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole("button", { name: "Discard" }));
  await fireEvent.press(screen.getByRole("button", { name: "Discard run" }));
  expect(onDiscard).toHaveBeenCalledTimes(1);
});

test("off, the two buttons are the neutral ones the page had", async () => {
  turnLook(false);
  const { onSave } = await show();
  expect(screen.queryByTestId("run-end-save")).toBeNull();
  expect(screen.queryByTestId("run-end-discard")).toBeNull();
  const save = screen.getByRole("button", { name: "Save to My activities" });
  expect(save).toHaveStyle({
    backgroundColor: color.surfaceRaised,
    borderColor: color.borderStrong,
  });
  expect(screen.getByText("Save")).toHaveStyle({ color: color.text });
  expect(screen.getByText("Discard")).toHaveStyle({ color: color.error });
  await fireEvent.press(save);
  expect(onSave).toHaveBeenCalledTimes(1);
});
