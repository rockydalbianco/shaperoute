/**
 * The morning notification's setting on the page «Ready today?» (TASK-603
 * part B3): on at 7:30, the time moves, off takes the notification back,
 * on again asks the phone; refused, it stays off and says why.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import type { PushPermission } from "../notifications/pushDevice";
import type { KeptValue } from "../storage/keptValue";
import {
  FIRST_REMINDER,
  type ReadyPhone,
  type ReadyReminder,
  reminderStore,
} from "./morningReady";
import { ReadyReminderSetting } from "./ReadyReminderSetting";

function store(start: ReadyReminder | null = null) {
  let value: unknown = start;
  const file: KeptValue = {
    load: () => value,
    save: (next) => {
      value = next;
      return true;
    },
  };
  return reminderStore(() => file);
}

function phone(permission: PushPermission, answer: PushPermission = permission) {
  const schedule = jest.fn(async () => {});
  const ready: ReadyPhone = {
    permission: async () => permission,
    ask: jest.fn(async () => answer),
    notifier: { scheduled: async () => [], schedule, cancel: async () => {} },
  };
  return { ready, schedule };
}

describe("ReadyReminderSetting", () => {
  it("shows the switch on at 7:30 and moves the time", async () => {
    const kept = store();
    await render(<ReadyReminderSetting store={kept} phone={phone("granted").ready} />);
    expect(
      screen.getByTestId("ready-reminder-switch").props.accessibilityState,
    ).toEqual({
      checked: true,
    });
    expect(screen.getByLabelText("Hour, 7")).toBeTruthy();
    expect(screen.getByLabelText("Minutes, 30")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Hour +"));
    await fireEvent.press(screen.getByLabelText("Minutes −"));
    expect(kept.load()).toMatchObject({ hour: 8, minute: 25 });
  });

  it("turns off, hiding the time, and on again asking the phone", async () => {
    const kept = store({ ...FIRST_REMINDER, asked: true });
    const fake = phone("granted");
    await render(<ReadyReminderSetting store={kept} phone={fake.ready} />);
    await fireEvent.press(screen.getByTestId("ready-reminder-switch"));
    expect(kept.load().on).toBe(false);
    expect(screen.queryByLabelText("Hour +")).toBeNull();
    await fireEvent.press(screen.getByTestId("ready-reminder-switch"));
    expect(fake.ready.ask).toHaveBeenCalledTimes(1);
    expect(kept.load().on).toBe(true);
  });

  it("stays off and says why when the phone refuses", async () => {
    const kept = store({ ...FIRST_REMINDER, on: false, asked: true });
    await render(<ReadyReminderSetting store={kept} phone={phone("denied").ready} />);
    await act(async () => {});
    expect(
      screen.getByText(
        "Notifications are off for MuW on this phone. Allow them in Settings to turn this on.",
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByTestId("ready-reminder-switch"));
    expect(kept.load().on).toBe(false);
  });

  it("says nothing of the phone before the card asked", async () => {
    await render(
      <ReadyReminderSetting store={store()} phone={phone("denied").ready} />,
    );
    await act(async () => {});
    expect(screen.queryByText(/Notifications are off/)).toBeNull();
  });
});
