import { render, waitFor } from "@testing-library/react-native";

import { CalendarInStep } from "./CalendarInStep";
import type { DoneItem, WantedEvent } from "./calendarEvents";
import { type CalendarKeeper, type CalendarStore, EMPTY_STORE } from "./calendarStore";
import type { PhoneCalendar } from "./phoneCalendar";

// TASK-635 (ADR-0482): the calendar kept in step while the app is open,
// without ever asking the phone for it.

jest.mock("expo-file-system");

const NOW = new Date(2026, 11, 21, 9, 0, 0);
const DONE: DoneItem = {
  id: "new",
  startedMs: new Date(2026, 11, 22, 8).getTime(),
  durationS: 1800,
  title: "Run",
  notes: "",
};

function fakes(start: Partial<CalendarStore> = {}) {
  const events = new Map<string, WantedEvent>();
  let asked = 0;
  const phone: PhoneCalendar = {
    access: async () => "granted",
    ask: async () => {
      asked += 1;
      return "granted";
    },
    calendar: async (id) => id ?? "muw-1",
    create: async (_calendarId, event) => {
      events.set(event.key, event);
      return event.key;
    },
    update: async () => true,
    remove: async () => {},
    removeCalendar: async () => {},
  };
  let kept: CalendarStore = { ...EMPTY_STORE, events: {}, ...start };
  const keeper: CalendarKeeper = {
    load: () => ({ ...kept, events: { ...kept.events } }),
    save: (store) => {
      kept = store;
    },
  };
  const read = jest.fn(async (): Promise<DoneItem[] | null> => [DONE]);
  return { phone, keeper, read, events, asked: () => asked };
}

const now = () => NOW;

test("on: the activities are written when the app opens, the phone not asked", async () => {
  const made = fakes({ on: true, sinceMs: NOW.getTime() });
  await render(<CalendarInStep enabled available {...made} now={now} />);
  await waitFor(() => expect(made.events.has("done:new")).toBe(true));
  expect(made.asked()).toBe(0);
});

test("«Add to calendar» off: nothing is read, nothing is written", async () => {
  const made = fakes();
  await render(<CalendarInStep enabled available {...made} now={now} />);
  expect(made.read).not.toHaveBeenCalled();
  expect(made.events.size).toBe(0);
});

test("the feature off, or an app built without the calendar: nothing", async () => {
  const made = fakes({ on: true });
  await render(<CalendarInStep enabled={false} available {...made} now={now} />);
  await render(<CalendarInStep enabled available={false} {...made} now={now} />);
  expect(made.read).not.toHaveBeenCalled();
});

test("a reading that did not come writes nothing", async () => {
  const made = fakes({ on: true });
  made.read.mockResolvedValue(null);
  await render(<CalendarInStep enabled available {...made} now={now} />);
  await waitFor(() => expect(made.read).toHaveBeenCalled());
  expect(made.events.size).toBe(0);
});
