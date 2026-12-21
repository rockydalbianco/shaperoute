import { fireEvent, render, screen } from "@testing-library/react-native";

import { DiarySendSheet } from "./DiarySendSheet";
import { FOOD_TABLE } from "./foodTable";
import type { Food } from "./foods";
import type { LocalDay } from "./localDay";
import { type DayMeals, NO_MEALS } from "./plan";

// «Send to my dietitian» (TASK-648): pick the week, the CSV is made on the
// phone and handed to the phone's share sheet.

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);

jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

// The phone's documents folder, in memory, as in nutritionStore.test.ts.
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
  return {
    File,
    Paths: {
      document: { uri: "file:///documents/" },
      cache: { uri: "file:///cache/" },
    },
    files,
  };
});

const disk = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

afterEach(() => {
  disk.files.clear();
});

function table(key: string): Food {
  const food = FOOD_TABLE.find((one) => one.key === key);
  if (food === undefined) {
    throw new Error(key);
  }
  return food;
}

const OATS = table("usda-173904");

// 2026-12-23 is a Wednesday; 2026-12-16 the Wednesday before.
const DIARY: { [day: LocalDay]: DayMeals } = {
  "2026-12-16": { ...NO_MEALS, breakfast: [{ food: OATS, grams: 60 }] },
  "2026-12-22": { ...NO_MEALS, lunch: [{ food: OATS, grams: 80 }] },
};

const mealsOn = (day: LocalDay): DayMeals => DIARY[day] ?? NO_MEALS;

async function open(
  today: LocalDay,
  over: Partial<Parameters<typeof DiarySendSheet>[0]> = {},
) {
  const share = jest.fn().mockResolvedValue("shared");
  const onClose = jest.fn();
  await render(
    <DiarySendSheet
      visible
      today={today}
      onClose={onClose}
      mealsOn={mealsOn}
      weighIns={[{ day: "2026-12-22", kg: 72.4 }]}
      share={share}
      {...over}
    />,
  );
  return { share, onClose };
}

test("it opens on this week in the middle of the week", async () => {
  await open("2026-12-23");
  expect(
    screen.getByRole("header", { name: "Send to my dietitian" }),
  ).toBeOnTheScreen();
  expect(screen.getByTestId("diary-send-this")).toBeChecked();
  expect(screen.getByTestId("diary-send-last")).not.toBeChecked();
});

test("on a Monday it opens on last week, the week just over", async () => {
  await open("2026-12-21");
  expect(screen.getByTestId("diary-send-last")).toBeChecked();
});

test("«Send» hands this week's file to the share sheet, named after its Monday", async () => {
  const { share } = await open("2026-12-23");
  await fireEvent.press(screen.getByTestId("diary-send-send"));
  expect(share).toHaveBeenCalledTimes(1);
  const [text, name] = share.mock.calls[0] as [string, string];
  expect(name).toBe("MuW-food-diary-2026-12-21.csv");
  expect(text).toContain("2026-12-22,Lunch,Rolled oats,80,g,303,11,54,5\r\n");
  expect(text).toContain("2026-12-22,Weight,,72.4,kg,,,,\r\n");
  // Last week's food is not in this week's file.
  expect(text).not.toContain("2026-12-16");
});

test("last week sends the week before", async () => {
  const { share } = await open("2026-12-23");
  await fireEvent.press(screen.getByTestId("diary-send-last"));
  await fireEvent.press(screen.getByTestId("diary-send-send"));
  const [text, name] = share.mock.calls[0] as [string, string];
  expect(name).toBe("MuW-food-diary-2026-12-14.csv");
  expect(text).toContain("2026-12-16,Breakfast,Rolled oats,60,g,227,8,41,4\r\n");
  expect(text).not.toContain("2026-12-22");
});

test("a week with nothing written says so, and «Send» is off", async () => {
  const { share } = await open("2026-12-23", { mealsOn: () => NO_MEALS, weighIns: [] });
  expect(
    screen.getByText("Nothing to send: your diary is empty for these days."),
  ).toBeOnTheScreen();
  expect(screen.getByTestId("diary-send-send")).toBeDisabled();
  await fireEvent.press(screen.getByTestId("diary-send-send"));
  expect(share).not.toHaveBeenCalled();
});

test("a share sheet that fails says so", async () => {
  await open("2026-12-23", { share: jest.fn().mockResolvedValue("failed") });
  expect(screen.queryByTestId("diary-send-failed")).toBeNull();
  await fireEvent.press(screen.getByTestId("diary-send-send"));
  expect(screen.getByTestId("diary-send-failed")).toHaveTextContent("Not available");
});

test("«Done» closes the sheet", async () => {
  const { onClose } = await open("2026-12-23");
  await fireEvent.press(screen.getByTestId("diary-send-done"));
  expect(onClose).toHaveBeenCalledTimes(1);
});
