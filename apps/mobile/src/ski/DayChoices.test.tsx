import { fireEvent, render, screen } from "@testing-library/react-native";
import { File, Paths } from "expo-file-system";

import { color } from "../theme/tokens";
import { DayChoices } from "./DayChoices";
import { forgetNotes, loadNotes } from "./dayNotesStore";
import {
  GEAR_SAVE_MS,
  loadGear,
  loadSnow,
  onSkiDayChange,
  saveGear,
  SKI_DAY_FILE,
} from "./skiDayStore";

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, Paths: { document: { uri: "file:///documents/" } } };
});

// The snow and the gear at the end of a day of skiing (TASK-406 part D2).

beforeEach(() => {
  // The file and the copy it is written through (TASK-566).
  for (const name of [SKI_DAY_FILE, `${SKI_DAY_FILE}.copy`]) {
    const file = new File(Paths.document, name);
    if (file.exists) {
      file.delete();
    }
  }
});

test("five snows, one or none, kept as chosen", async () => {
  await render(<DayChoices />);
  expect(screen.getByText("How was the snow?")).toBeOnTheScreen();
  for (const name of ["Powder", "Groomed", "Icy", "Spring", "Heavy"]) {
    expect(screen.getByText(name)).toBeOnTheScreen();
  }
  await fireEvent.press(screen.getByTestId("snow-groomed"));
  expect(loadSnow()).toBe("groomed");
  expect(screen.getByTestId("snow-groomed")).toBeSelected();
  await fireEvent.press(screen.getByTestId("snow-icy"));
  expect(loadSnow()).toBe("icy");
  expect(screen.getByTestId("snow-groomed")).not.toBeSelected();
  // The same again takes it away.
  await fireEvent.press(screen.getByTestId("snow-icy"));
  expect(loadSnow()).toBeNull();
});

test("the gear of the last day fills the field, and stays as written", async () => {
  saveGear("Ski Atomic Redster");
  await render(<DayChoices />);
  const field = screen.getByLabelText("Your gear");
  expect(field.props.value).toBe("Ski Atomic Redster");
  expect(field.props.placeholder).toBe("Ski or snowboard, brand and model");
  await fireEvent.changeText(field, "Snowboard Burton");
  expect(loadGear()).toBe("Snowboard Burton");
});

test("the gear is kept a moment after the last letter, at once on leaving the field or the day", async () => {
  // TASK-557 part B: not a file write at each letter.
  jest.useFakeTimers();
  try {
    const told = jest.fn();
    const stop = onSkiDayChange(told);
    const view = await render(<DayChoices />);
    const field = screen.getByLabelText("Your gear");
    await fireEvent.changeText(field, "S");
    await fireEvent.changeText(field, "Sn");
    await fireEvent.changeText(field, "Sno");
    expect(told).not.toHaveBeenCalled();
    jest.advanceTimersByTime(GEAR_SAVE_MS);
    expect(told).toHaveBeenCalledTimes(1);
    await fireEvent.changeText(field, "Snow");
    await fireEvent(field, "blur");
    expect(told).toHaveBeenCalledTimes(2);
    await fireEvent.changeText(field, "Snowb");
    await view.unmount();
    expect(told).toHaveBeenCalledTimes(3);
    stop();
    expect(loadGear()).toBe("Snowb");
  } finally {
    jest.useRealTimers();
  }
});

test("with a colour, the snow chosen is filled with it (TASK-523 G2)", async () => {
  await render(<DayChoices colour={color.sport.snow} />);
  await fireEvent.press(screen.getByTestId("snow-groomed"));
  expect(screen.getByTestId("snow-groomed")).toHaveStyle({
    backgroundColor: color.sport.snow,
  });
  expect(screen.getByText("Groomed")).toHaveStyle({ color: color.background });
  expect(screen.getByTestId("snow-icy")).not.toHaveStyle({
    backgroundColor: color.sport.snow,
  });
});

test("without a colour, the snow chosen is filled as before", async () => {
  await render(<DayChoices />);
  await fireEvent.press(screen.getByTestId("snow-groomed"));
  expect(screen.getByTestId("snow-groomed")).toHaveStyle({
    backgroundColor: color.text,
  });
  expect(screen.getByText("Groomed")).toHaveStyle({ color: color.surface });
});

test("with a colour, a snow chosen plays its own animation (TASK-523 G2)", async () => {
  await render(<DayChoices colour={color.sport.snow} />);
  const hidden = { includeHiddenElements: true };
  expect(screen.queryByTestId(/^snow-burst-/, hidden)).toBeNull();
  await fireEvent.press(screen.getByTestId("snow-powder"));
  expect(screen.getByTestId("snow-burst-powder", hidden)).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId("snow-heavy"));
  expect(screen.getByTestId("snow-burst-heavy", hidden)).toBeOnTheScreen();
  expect(screen.queryByTestId("snow-burst-powder", hidden)).toBeNull();
  // Taken away, nothing plays.
  await fireEvent.press(screen.getByTestId("snow-heavy"));
  expect(screen.queryByTestId(/^snow-burst-/, hidden)).toBeNull();
});

test("without a colour, no animation", async () => {
  await render(<DayChoices />);
  await fireEvent.press(screen.getByTestId("snow-powder"));
  expect(
    screen.queryByTestId(/^snow-burst-/, { includeHiddenElements: true }),
  ).toBeNull();
});

test("with a colour, each snow has its sign, the chosen one in the page's colour", async () => {
  await render(<DayChoices colour={color.sport.snow} />);
  const hidden = { includeHiddenElements: true };
  for (const name of ["powder", "groomed", "icy", "spring", "heavy"]) {
    expect(screen.getByTestId(`snow-sign-${name}`, hidden)).toHaveStyle({
      tintColor: color.text,
    });
  }
  await fireEvent.press(screen.getByTestId("snow-icy"));
  expect(screen.getByTestId("snow-sign-icy", hidden)).toHaveStyle({
    tintColor: color.background,
  });
});

test("without a colour, no signs", async () => {
  await render(<DayChoices />);
  expect(
    screen.queryByTestId(/^snow-sign-/, { includeHiddenElements: true }),
  ).toBeNull();
});

// TASK-549 part E: with the day's key, its rating and après-ski under the snow.

test("with the day's key: the rating and the après-ski, kept for that day", async () => {
  forgetNotes();
  await render(<DayChoices dayKey="day1" />);
  await fireEvent.press(screen.getByTestId("day-rating-5"));
  await fireEvent.press(screen.getByTestId("apres-no"));
  expect(loadNotes("day1")).toEqual({ rating: 5, apres: false });
});

test("without a key: the snow and the gear only", async () => {
  await render(<DayChoices />);
  expect(screen.queryByTestId("ski-day-notes")).toBeNull();
});
