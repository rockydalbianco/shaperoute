import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";

import type { SkiDaySent } from "../api/skiDays";
import { forgetNotes, loadNotes, saveNotes, shareNotes } from "../ski/dayNotesStore";
import { DrawingsContext, useDrawingsDoor } from "../social/drawingsDoor";
import { SkiDayNotes } from "./SkiDayNotes";

// The rating and the après-ski of a day (TASK-549 part E): kept by the
// day's key, on the phone only. Without the documents folder of the phone
// (the tests'), the notes live while the app does.

beforeEach(() => forgetNotes());

test("stars and après-ski are kept for the day, and the line says where", async () => {
  await render(<SkiDayNotes dayKey="k1" />);
  expect(screen.queryByRole("header", { name: "Rating and après-ski" })).toBeNull();
  expect(
    screen.getByText("Only on this phone: nobody else sees it."),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("day-rating-4"));
  await fireEvent.press(screen.getByTestId("apres-yes"));
  expect(loadNotes("k1")).toEqual({
    rating: 4,
    apres: true,
  });
  expect(loadNotes("k2").rating).toBeNull();
  // The same star again takes the rating away.
  await fireEvent.press(screen.getByTestId("day-rating-4"));
  expect(loadNotes("k1").rating).toBeNull();
});

test("in a day opened from «Days»: under its title", async () => {
  await render(<SkiDayNotes dayKey="k1" titled />);
  expect(
    screen.getByRole("header", { name: "Rating and après-ski" }),
  ).toBeOnTheScreen();
});

// «Share rating and après-ski» (part G): off at first; on, the notes go to
// the server and the line says where they count.

const SHARED =
  "Shared: it counts on the evenings leaderboard once the day is published.";

function doorOf(answer: SkiDaySent = "sent") {
  return {
    shareSkiNotesOf: jest.fn(async (_key: string, _notes: unknown) => answer),
    unshareSkiNotesOf: jest.fn(async (_key: string) => answer),
  };
}

function DoorWith({
  children,
  door,
}: {
  children: ReactNode;
  door: ReturnType<typeof doorOf>;
}) {
  const nothing = useDrawingsDoor();
  return (
    <DrawingsContext.Provider value={{ ...nothing, ...door }}>
      {children}
    </DrawingsContext.Provider>
  );
}

const shareSwitch = () =>
  screen.getByRole("switch", { name: "Share rating and après-ski" });

test("off at first, and not to be turned on with nothing said", async () => {
  const door = doorOf();
  await render(
    <DoorWith door={door}>
      <SkiDayNotes dayKey="k1" titled />
    </DoorWith>,
  );
  expect(shareSwitch()).toBeDisabled();
  expect(shareSwitch().props.accessibilityState.checked).toBe(false);
  await fireEvent.press(screen.getByTestId("day-rating-4"));
  expect(shareSwitch()).toBeEnabled();
  expect(door.shareSkiNotesOf).not.toHaveBeenCalled();
});

test("on: the notes go, each change again, and the line says where", async () => {
  const door = doorOf();
  saveNotes("k1", { rating: 4, apres: null });
  await render(
    <DoorWith door={door}>
      <SkiDayNotes dayKey="k1" titled />
    </DoorWith>,
  );
  await fireEvent.press(shareSwitch());
  expect(door.shareSkiNotesOf).toHaveBeenCalledWith("k1", { rating: 4, apres: null });
  expect(screen.getByText(SHARED)).toBeOnTheScreen();
  expect(screen.queryByText("Only on this phone: nobody else sees it.")).toBeNull();
  expect(loadNotes("k1").sharing).toBe("sent");
  await fireEvent.press(screen.getByTestId("apres-yes"));
  expect(door.shareSkiNotesOf).toHaveBeenLastCalledWith("k1", {
    rating: 4,
    apres: true,
  });
  await fireEvent.press(shareSwitch());
  expect(door.unshareSkiNotesOf).toHaveBeenCalledWith("k1");
  expect(
    screen.getByText("Only on this phone: nobody else sees it."),
  ).toBeOnTheScreen();
  expect(loadNotes("k1")).toEqual({ rating: 4, apres: true });
});

test("in a day from «Days», a send that did not go says so and goes again", async () => {
  const door = doorOf("later");
  saveNotes("k1", { rating: 3, apres: true });
  shareNotes("k1", true);
  await render(
    <DoorWith door={door}>
      <SkiDayNotes dayKey="k1" titled />
    </DoorWith>,
  );
  expect(screen.getByText("Could not share. Try again.")).toBeOnTheScreen();
  door.shareSkiNotesOf.mockResolvedValue("sent");
  await act(async () => fireEvent.press(screen.getByTestId("ski-day-notes-again")));
  expect(door.shareSkiNotesOf).toHaveBeenCalledTimes(2);
  expect(screen.queryByText("Could not share. Try again.")).toBeNull();
});

test("at the end of a day, not saved yet: it waits without a word", async () => {
  const door = doorOf("later");
  saveNotes("k1", { rating: 5, apres: null });
  await render(
    <DoorWith door={door}>
      <SkiDayNotes dayKey="k1" />
    </DoorWith>,
  );
  await fireEvent.press(shareSwitch());
  expect(door.shareSkiNotesOf).toHaveBeenCalledTimes(1);
  expect(screen.getByText(SHARED)).toBeOnTheScreen();
  expect(screen.queryByText("Could not share. Try again.")).toBeNull();
  expect(loadNotes("k1").sharing).toBe("put");
});
