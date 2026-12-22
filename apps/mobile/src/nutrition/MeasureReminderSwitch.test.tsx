/**
 * «Remind me every month» (TASK-674 part A): born off; the phone is asked
 * only when the person turns it on; refused, it stays off and says why;
 * off again, the notification is taken back. Switched off: not shown,
 * nothing asked, nothing scheduled.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import {
  appMeasureMonth,
  forgetMeasureMonth,
  MEASURE_NOTICE_ID,
  type MeasurePhone,
} from "../body/measureReminder";
import type { PushPermission } from "../notifications/pushDevice";
import { MeasureReminderSwitch } from "./MeasureReminderSwitch";

const mockSwitch = { on: true };

jest.mock("../body/measureMonthOn", () => ({
  get MEASURE_MONTH_ON() {
    return mockSwitch.on;
  },
  measuresPaused: () => false,
}));

jest.mock("../body/measurementsOn", () => ({ MEASUREMENTS_ON: true }));

jest.mock("../permissions/OpenSettings", () => ({ OpenSettings: () => null }));

// The phone of the app's own sync at each sign-in: nothing scheduled there.
jest.mock("expo-notifications", () => ({
  SchedulableTriggerInputTypes: { MONTHLY: "monthly" },
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  scheduleNotificationAsync: jest.fn(async () => "id"),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  getPermissionsAsync: jest.fn(async () => ({
    status: "undetermined",
    granted: false,
  })),
  requestPermissionsAsync: jest.fn(async () => ({ status: "denied", granted: false })),
}));

// The phone's documents folder, in memory.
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
  return { File, Paths: { document: { uri: "file:///documents/" } }, files };
});

const disk = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

function phone(answer: PushPermission) {
  const scheduled: string[] = [];
  const owners: number[] = [];
  let permission: PushPermission = "undetermined";
  const fake: MeasurePhone = {
    permission: jest.fn(async () => permission),
    ask: jest.fn(async () => {
      permission = answer;
      return answer;
    }),
    notifier: {
      scheduled: async () => [...scheduled],
      schedule: jest.fn(async (_title: string, _body: string, owner: number) => {
        scheduled.push(MEASURE_NOTICE_ID);
        owners.push(owner);
      }),
      cancel: jest.fn(async (id: string) => {
        scheduled.splice(scheduled.indexOf(id), 1);
      }),
    },
  };
  return { fake, scheduled, owners };
}

beforeEach(() => {
  mockSwitch.on = true;
  setCurrentOwner(12);
});

afterEach(async () => {
  await act(async () => {
    setCurrentOwner(null);
    forgetMeasureMonth();
  });
  disk.files.clear();
});

test("born off; turned on, the phone is asked and the 1st is scheduled", async () => {
  const { fake, scheduled, owners } = phone("granted");
  await render(<MeasureReminderSwitch phone={fake} />);
  const toggle = screen.getByRole("switch", { name: "Remind me every month" });
  expect(toggle).not.toBeChecked();
  expect(
    screen.getByText("A notification on the 1st of each month."),
  ).toBeOnTheScreen();
  expect(fake.ask).not.toHaveBeenCalled();

  await fireEvent.press(toggle);
  expect(fake.ask).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("switch")).toBeChecked();
  expect(appMeasureMonth().on).toBe(true);
  expect(scheduled).toEqual([MEASURE_NOTICE_ID]);
  // For the account signed in: touched under another, it opens nothing.
  expect(owners).toEqual([12]);

  await fireEvent.press(screen.getByRole("switch"));
  expect(screen.getByRole("switch")).not.toBeChecked();
  expect(scheduled).toEqual([]);
  expect(fake.ask).toHaveBeenCalledTimes(1);
});

test("refused, it stays off and says why", async () => {
  const { fake, scheduled } = phone("denied");
  await render(<MeasureReminderSwitch phone={fake} />);
  await fireEvent.press(screen.getByRole("switch"));
  expect(screen.getByRole("switch")).not.toBeChecked();
  expect(
    screen.getByText(
      "Notifications are off for MuW on this phone. Allow them in Settings to turn this on.",
    ),
  ).toBeOnTheScreen();
  expect(scheduled).toEqual([]);
});

test("switched off: not shown, nothing asked, nothing scheduled", async () => {
  mockSwitch.on = false;
  const { fake, scheduled } = phone("granted");
  await render(<MeasureReminderSwitch phone={fake} />);
  expect(screen.toJSON()).toBeNull();
  expect(fake.ask).not.toHaveBeenCalled();
  expect(fake.permission).not.toHaveBeenCalled();
  expect(scheduled).toEqual([]);
});
