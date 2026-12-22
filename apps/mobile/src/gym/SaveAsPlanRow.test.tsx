import type { GymSet } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Alert } from "react-native";

import { forgetPlans, keepPlan, plansOf, todayPlan } from "./plans";
import { SaveAsPlanRow } from "./SaveAsPlanRow";

// «Save as plan» at the end of a free workout (TASK-638, the user's D2–D5
// of 2026-12-22): the row, «Plan name» written in, «Save plan» keeps the
// plan at once, «Added to your plans»; 20 plans already: the Feed's alert.
// Its days (2026-12-23): the start day chosen, none → no «Save plan»; kept
// first, so it is «Today» on its days.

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
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const OWNER = 7;
const T0 = new Date(2026, 11, 22, 18).getTime();
const SETS: GymSet[] = [
  {
    exercise: "bench_press",
    kind: "load",
    reps: 10,
    load_kg: 60,
    at_s: 60,
    live: true,
  },
  {
    exercise: "bench_press",
    kind: "load",
    reps: 8,
    load_kg: 62.5,
    at_s: 240,
    live: true,
  },
  { exercise: "plank", kind: "timed", duration_s: 60, at_s: 420, live: true },
];

beforeEach(() => {
  files.clear();
  forgetPlans();
});

it("keeps the workout as a plan on the day it began, under the name written in", async () => {
  await render(<SaveAsPlanRow owner={OWNER} sets={SETS} startedMs={T0} />);
  await fireEvent.press(screen.getByText("Save as plan"));
  expect(screen.getByTestId("save-as-plan-input").props.value).toBe("Workout 22 Dec");
  await fireEvent.changeText(screen.getByTestId("save-as-plan-input"), "  Push day ");
  await fireEvent.press(screen.getByText("Save plan"));

  expect(screen.getByTestId("save-as-plan-added")).toHaveTextContent(
    "Added to your plans",
  );
  expect(screen.queryByText("Save as plan")).toBeNull();
  const [plan] = plansOf(OWNER);
  expect(plan).toMatchObject({
    name: "Push day",
    days: [2],
    position: 0,
    state: "waiting",
    items: [
      { exercise: "bench_press", kind: "load", sets: 2, reps: 8, load_kg: 62.5 },
      { exercise: "plank", kind: "timed", sets: 1, duration_s: 60 },
    ],
  });
  expect(plan.program).toBeUndefined();
});

it("keeps nothing with an empty name", async () => {
  await render(<SaveAsPlanRow owner={OWNER} sets={SETS} startedMs={T0} />);
  await fireEvent.press(screen.getByText("Save as plan"));
  await fireEvent.changeText(screen.getByTestId("save-as-plan-input"), "   ");
  await fireEvent.press(screen.getByText("Save plan"));
  expect(plansOf(OWNER)).toEqual([]);
  expect(screen.queryByTestId("save-as-plan-added")).toBeNull();
});

it("says so with 20 plans already, and keeps nothing", async () => {
  for (let n = 0; n < 20; n += 1) {
    keepPlan(OWNER, `plan${n}`, { name: `Plan ${n}`, days: [], items: [] });
  }
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await render(<SaveAsPlanRow owner={OWNER} sets={SETS} startedMs={T0} />);
  await fireEvent.press(screen.getByText("Save as plan"));
  expect(alert).toHaveBeenCalledWith(
    "You already have 20 plans: delete one to add this.",
  );
  expect(screen.queryByTestId("save-as-plan-name")).toBeNull();
  expect(plansOf(OWNER)).toHaveLength(20);
  alert.mockRestore();
});

it("shows no row for a workout with only warm-up sets", async () => {
  await render(
    <SaveAsPlanRow
      owner={OWNER}
      sets={[{ ...SETS[0], warmup: true }]}
      startedMs={T0}
    />,
  );
  expect(screen.queryByText("Save as plan")).toBeNull();
});

it("keeps the days chosen, and nothing with no day", async () => {
  await render(<SaveAsPlanRow owner={OWNER} sets={SETS} startedMs={T0} />);
  await fireEvent.press(screen.getByText("Save as plan"));
  const tuesday = screen.getByTestId("save-as-plan-day-2");
  expect(tuesday.props.accessibilityState).toEqual({ checked: true });
  expect(tuesday.props.accessibilityLabel).toBe("Tue");
  await fireEvent.press(tuesday);
  expect(screen.getByTestId("save-as-plan-save").props.accessibilityState).toEqual(
    expect.objectContaining({ disabled: true }),
  );
  await fireEvent.press(screen.getByText("Save plan"));
  expect(plansOf(OWNER)).toEqual([]);

  await fireEvent.press(screen.getByTestId("save-as-plan-day-5"));
  await fireEvent.press(screen.getByTestId("save-as-plan-day-1"));
  await fireEvent.press(screen.getByText("Save plan"));
  expect(plansOf(OWNER)[0].days).toEqual([1, 5]);
});

it("counts the day a workout began, after midnight too", async () => {
  // Monday 21 December, 23:30: ended on Tuesday.
  const late = new Date(2026, 11, 21, 23, 30).getTime();
  await render(<SaveAsPlanRow owner={OWNER} sets={SETS} startedMs={late} />);
  await fireEvent.press(screen.getByText("Save as plan"));
  expect(screen.getByTestId("save-as-plan-input").props.value).toBe("Workout 21 Dec");
  await fireEvent.press(screen.getByText("Save plan"));
  expect(plansOf(OWNER)[0].days).toEqual([1]);
});

it("comes first, so it is today's on a day another plan has too", async () => {
  keepPlan(OWNER, "push", {
    name: "Push",
    days: [2, 4],
    items: [{ exercise: "bench_press", kind: "load", sets: 3 }],
  });
  await render(<SaveAsPlanRow owner={OWNER} sets={SETS} startedMs={T0} />);
  await fireEvent.press(screen.getByText("Save as plan"));
  await fireEvent.press(screen.getByText("Save plan"));

  const [mine, push] = plansOf(OWNER);
  expect(mine.name).toBe("Workout 22 Dec");
  expect(push).toMatchObject({ key: "push", position: 1 });
  expect(todayPlan(plansOf(OWNER), new Date(2026, 11, 29, 9))?.key).toBe(mine.key);
  // On Thursday, Push's own day, Push as before.
  expect(todayPlan(plansOf(OWNER), new Date(2026, 11, 24, 9))?.key).toBe("push");
});
