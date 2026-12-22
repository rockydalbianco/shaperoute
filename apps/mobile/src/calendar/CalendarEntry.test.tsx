import { Alert } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { CalendarEntry, refusedText } from "./CalendarEntry";
import type { DoneItem, WantedEvent } from "./calendarEvents";
import { type CalendarKeeper, type CalendarStore, EMPTY_STORE } from "./calendarStore";
import type { CalendarAccess, PhoneCalendar } from "./phoneCalendar";

// «Calendar» in «Apps and devices» (TASK-635, ADR-0482): nothing until it
// is on, the phone asked only at the switch, the history after a yes.

jest.mock("expo-file-system");

const NOW = new Date(2026, 11, 21, 9, 0, 0);
const OLD: DoneItem = {
  id: "old",
  startedMs: new Date(2026, 5, 1, 8).getTime(),
  durationS: 1800,
  title: "Run",
  notes: "",
};

function fakes(access: CalendarAccess = "granted") {
  const events = new Map<string, WantedEvent>();
  let asked = 0;
  let calendars = 0;
  const phone: PhoneCalendar = {
    access: async () => access,
    ask: async () => {
      asked += 1;
      return access;
    },
    calendar: async (id) => {
      if (id !== null) {
        return id;
      }
      calendars += 1;
      return `muw-${calendars}`;
    },
    create: async (_calendarId, event) => {
      events.set(event.key, event);
      return event.key;
    },
    update: async () => true,
    remove: async (id) => {
      events.delete(id);
    },
    removeCalendar: async () => {
      events.clear();
    },
  };
  let kept: CalendarStore = { ...EMPTY_STORE, events: {} };
  const keeper: CalendarKeeper = {
    load: () => ({ ...kept, events: { ...kept.events } }),
    save: (store) => {
      kept = store;
    },
  };
  const read = jest.fn(async () => [OLD]);
  return { phone, keeper, read, events, asked: () => asked, kept: () => kept };
}

async function show(made: ReturnType<typeof fakes>, more: { enabled?: boolean } = {}) {
  return await render(
    <CalendarEntry
      enabled={more.enabled ?? true}
      available
      phone={made.phone}
      keeper={made.keeper}
      read={made.read}
      now={() => NOW}
    />,
  );
}

afterEach(() => {
  jest.restoreAllMocks();
});

test("with the feature off there is no entry", async () => {
  const made = fakes();
  await show(made, { enabled: false });
  expect(screen.queryByTestId("apps-devices-calendar")).toBeNull();
  expect(made.asked()).toBe(0);
});

test("in an app built without the calendar there is no entry", async () => {
  const made = fakes();
  await render(
    <CalendarEntry enabled available={false} phone={made.phone} keeper={made.keeper} />,
  );
  expect(screen.queryByTestId("apps-devices-calendar")).toBeNull();
});

test("off at first: the switch, and the phone not asked", async () => {
  const made = fakes();
  await show(made);
  expect(screen.getByText("Calendar")).toBeTruthy();
  expect(screen.getByTestId("calendar-switch").props.value).toBe(false);
  expect(screen.queryByText("Add past activities too")).toBeNull();
  expect(screen.queryByText("Remove everything from the calendar")).toBeNull();
  expect(made.asked()).toBe(0);
});

test("turned on: the phone is asked once and the calendar is written", async () => {
  const made = fakes();
  await show(made);
  fireEvent(screen.getByTestId("calendar-switch"), "valueChange", true);
  await waitFor(() =>
    expect(screen.getByText("Remove everything from the calendar")).toBeTruthy(),
  );
  expect(made.asked()).toBe(1);
  expect(made.kept().on).toBe(true);
  expect(made.kept().calendarId).toBe("muw-1");
  expect(screen.getByText("Add past activities too")).toBeTruthy();
  // The activity of June waits for the history.
  expect(made.events.has("done:old")).toBe(false);
});

test("the phone says no: the switch stays off and the way out is said", async () => {
  const made = fakes("blocked");
  await show(made);
  fireEvent(screen.getByTestId("calendar-switch"), "valueChange", true);
  await waitFor(() =>
    expect(
      screen.getByText(
        "MuW can't write to the calendar. Allow it in Settings › MuW › Calendars.",
      ),
    ).toBeTruthy(),
  );
  expect(made.kept().on).toBe(false);
  expect(screen.getByTestId("calendar-switch").props.value).toBe(false);
});

test("the history: the number is asked first, then written with the yes", async () => {
  const made = fakes();
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await show(made);
  fireEvent(screen.getByTestId("calendar-switch"), "valueChange", true);
  await waitFor(() => expect(screen.getByText("Add past activities too")).toBeTruthy());
  fireEvent.press(screen.getByText("Add past activities too"));
  await waitFor(() => expect(alert).toHaveBeenCalled());
  const [title, , buttons] = alert.mock.calls[0];
  expect(title).toBe("Add 1 activity to the calendar?");
  expect(made.events.has("done:old")).toBe(false);
  await act(async () => {
    buttons?.find((one) => one.text === "Add")?.onPress?.();
  });
  await waitFor(() => expect(screen.getByText("1 activity added")).toBeTruthy());
  expect(made.events.has("done:old")).toBe(true);
  expect(screen.queryByText("Add past activities too")).toBeNull();
});

test("«Remove everything» asks, then the calendar is gone and the switch off", async () => {
  const made = fakes();
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await show(made);
  fireEvent(screen.getByTestId("calendar-switch"), "valueChange", true);
  await waitFor(() =>
    expect(screen.getByText("Remove everything from the calendar")).toBeTruthy(),
  );
  fireEvent.press(screen.getByText("Remove everything from the calendar"));
  const [title, , buttons] = alert.mock.calls[0];
  expect(title).toBe(
    "Remove the «MuW» calendar and all its events? Your activities stay in MuW.",
  );
  await act(async () => {
    buttons?.find((one) => one.text === "Remove")?.onPress?.();
  });
  await waitFor(() =>
    expect(screen.queryByText("Remove everything from the calendar")).toBeNull(),
  );
  expect(made.kept()).toEqual({ ...EMPTY_STORE, events: {} });
  expect(made.events.size).toBe(0);
});

test("on Android the way out names Android's own settings", () => {
  expect(refusedText("android")).toBe(
    "MuW can't write to the calendar. Allow it in Settings › Apps › MuW › Permissions › Calendar.",
  );
  expect(refusedText("ios")).toBe(
    "MuW can't write to the calendar. Allow it in Settings › MuW › Calendars.",
  );
});
