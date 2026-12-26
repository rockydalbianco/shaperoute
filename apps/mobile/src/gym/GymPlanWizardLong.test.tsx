/**
 * The long run of a plan toward a race changed in the guide (TASK-704): the
 * weeks are counted again, so the last one never jumps to the race (a
 * marathon copied went from 19.5 to 42 km); when there is no time for it the
 * guide says so and what to do, as at «By when?»; a plan opened and saved
 * without touching it stays as it was.
 */
import type { GymPlan, GymProgram } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { GymPlanWizard, type WizardDraft } from "./GymPlanWizard";
import { planFromPosted } from "./planCopy";
import { sessionsOfWeek } from "./program";

jest.mock("expo-file-system", () => {
  class File {
    exists = false;
    create(): void {}
    write(): void {}
    textSync(): string {
      return "";
    }
    delete(): void {}
  }
  return { File, Paths: { document: { uri: "file:///documents/" } } };
});

// Friday 25 December 2026.
const TODAY = new Date(2026, 11, 25, 9);

beforeEach(() => {
  jest.useFakeTimers({ now: TODAY });
});

afterEach(() => {
  jest.useRealTimers();
});

const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));

async function times(count: number, testID: string) {
  for (let i = 0; i < count; i += 1) {
    await press(testID);
  }
}

/** Gym on Monday, an easy run on Tuesday, the long one on Sunday. */
function programOf(
  longM: number,
  weeks: number,
  target: Pick<NonNullable<GymProgram["target"]>, "distance_m" | "on">,
): GymProgram {
  return {
    goal: "muscle",
    starts_on: "2026-12-28",
    weeks,
    mode: "load",
    step_kg: 2.5,
    rest_s: 90,
    sessions: [
      {
        day: 1,
        name: "Full body A",
        items: [{ exercise: "bench_press", kind: "load", sets: 4, reps: 10 }],
      },
      {
        day: 2,
        name: "Easy run",
        items: [],
        run: { kind: "easy", distance_m: longM / 2 },
      },
      {
        day: 7,
        name: "Long run",
        items: [],
        run: { kind: "long", distance_m: longM },
      },
    ],
    custom: [],
    target: { sport: "run", ...target },
  };
}

function planOf(program: GymProgram): GymPlan {
  return {
    key: "a1",
    name: "The race",
    days: [1, 2, 7],
    items: [],
    position: 0,
    updated_at: "2026-12-24T09:00:00Z",
    program,
  };
}

async function opened(plan: GymPlan, props: { copied?: boolean } = {}) {
  const onSave = jest.fn();
  await render(
    <GymPlanWizard
      plan={plan}
      startAt="plan"
      onSave={onSave}
      onClose={() => {}}
      {...props}
    />,
  );
  return (): GymProgram => (onSave.mock.calls[0][0] as WizardDraft).program;
}

/** The long runs, week by week. */
function longsOf(program: GymProgram): number[] {
  return Array.from(
    { length: program.weeks },
    (_, i) =>
      sessionsOfWeek(program, i + 1).find((one) => one.run?.kind === "long")?.run
        ?.distance_m ?? 0,
  );
}

/** The long runs that go over the longest before them by more than
 * the ladder's step, a tenth with its slack, and half a kilometre of
 * rounding: none, or the last week jumps. */
function jumpsOf(program: GymProgram): number[] {
  const longs = longsOf(program);
  return longs.filter(
    (one, i) => i > 0 && one > Math.max(...longs.slice(0, i)) * 1.12 + 500,
  );
}

/** A marathon someone posted: from a long run of 25 km, 8 weeks. */
const COPY = planFromPosted(
  {
    name: "Marathon",
    days: [1, 2, 7],
    items: [],
    program: programOf(25_000, 8, { distance_m: 42_195 }),
  } as unknown as Parameters<typeof planFromPosted>[0],
  TODAY,
);

test("a marathon copied: its weeks are those of one's own long run", async () => {
  const saved = await opened(COPY, { copied: true });
  // «How do you run today?» as proposed: 12 km.
  await times(3, "wizard-next");
  expect(saved().weeks).toBe(18);
  const longs = longsOf(saved());
  expect(longs[0]).toBe(12_000);
  expect(longs.at(-1)).toBe(42_000);
  expect(jumpsOf(saved())).toEqual([]);
});

test("a marathon copied by a beginner: 24 weeks are not enough, and it says so", async () => {
  const saved = await opened(COPY, { copied: true });
  await press("runner-levels");
  await press("runner-level-420");
  await times(2, "wizard-next");
  // The last page: from 6 km the marathon is too far for a plan.
  expect(screen.getByTestId("plan-name")).toBeOnTheScreen();
  expect(screen.getByTestId("target-short")).toHaveTextContent(
    /In 24 weeks you get to/,
  );
  expect(screen.queryByTestId("target-move-date")).toBeNull();
  expect(screen.getByTestId("wizard-next")).toBeDisabled();
  await press("target-reach");
  await press("wizard-next");
  expect(saved().target?.distance_m).toBeLessThan(42_195);
  expect(jumpsOf(saved())).toEqual([]);
});

test("without a date, a shorter long run gets more weeks; the same again, the same", async () => {
  const plan = planOf(programOf(8000, 14, { distance_m: 21_097 }));
  const saved = await opened(plan);
  await press("wizard-tab-2");
  await times(5, "run-less");
  expect(screen.getByTestId("run-value")).toHaveTextContent("5.5");
  expect(screen.queryByTestId("target-short")).toBeNull();
  await times(5, "run-more");
  await times(3, "wizard-next");
  expect(saved()).toEqual(plan.program);
});

test("without a date, a long run of 5.5 km: 19 weeks and no jump at the end", async () => {
  const saved = await opened(planOf(programOf(8000, 14, { distance_m: 21_097 })));
  await press("wizard-tab-2");
  await times(5, "run-less");
  await press("wizard-next");
  expect(screen.getAllByTestId(/^wizard-week-\d+$/)).toHaveLength(19);
  await times(2, "wizard-next");
  expect(saved().weeks).toBe(19);
  expect(jumpsOf(saved())).toEqual([]);
});

describe("toward a date", () => {
  const RACE = planOf(programOf(8000, 14, { distance_m: 21_097, on: "2027-04-04" }));

  /** The long run at 5.5 km: 19 weeks are needed, 14 are there. */
  async function shortened() {
    const saved = await opened(RACE);
    await press("wizard-tab-2");
    await times(5, "run-less");
    expect(screen.getByTestId("target-short")).toHaveTextContent(
      /For 21[.,]1 km you need 19 weeks, you have 14\./,
    );
    expect(screen.getByTestId("wizard-next")).toBeDisabled();
    return saved;
  }

  test("too little time says so: a later date", async () => {
    const saved = await shortened();
    await press("target-move-date");
    expect(screen.queryByTestId("target-short")).toBeNull();
    await times(3, "wizard-next");
    expect(saved()).toMatchObject({
      starts_on: "2026-12-28",
      weeks: 19,
      target: { distance_m: 21_097, on: "2027-05-09" },
    });
    expect(jumpsOf(saved())).toEqual([]);
  });

  test("too little time says so: a nearer target", async () => {
    const saved = await shortened();
    await press("target-reach");
    expect(screen.queryByTestId("target-short")).toBeNull();
    await times(3, "wizard-next");
    const { weeks, target } = saved();
    expect(weeks).toBe(14);
    expect(target?.on).toBe("2027-04-04");
    expect(target?.distance_m).toBeLessThan(21_097);
    expect(jumpsOf(saved())).toEqual([]);
  });

  test("the first week changed in «Weeks» counts too", async () => {
    await opened(RACE);
    await press("wizard-next");
    await press("wizard-week-1");
    await press("wizard-tab-2");
    await times(5, "run-less");
    await press("wizard-next");
    expect(screen.getByTestId("target-short")).toBeOnTheScreen();
    expect(screen.getByTestId("wizard-next")).toBeDisabled();
  });

  test("opened and saved without touching it, it is as it was", async () => {
    const saved = await opened(RACE);
    await times(3, "wizard-next");
    expect(saved()).toEqual(RACE.program);
  });

  test("through «How do you run today?» it keeps its own long run", async () => {
    const saved = await opened(RACE);
    await press("wizard-back");
    // Its paces, «Looks good», the plan, the weeks, the last page.
    await times(5, "wizard-next");
    expect(saved()).toMatchObject({ weeks: 14, target: RACE.program?.target });
    expect(longsOf(saved())).toEqual(longsOf(RACE.program as GymProgram));
  });

  test("one cut to 4 weeks before the fix stays so until its long run changes", async () => {
    const cut = planOf({ ...(RACE.program as GymProgram), weeks: 4 });
    const saved = await opened(cut);
    await times(3, "wizard-next");
    expect(saved()).toEqual(cut.program);
  });
});

describe("a week by hand that no longer fits", () => {
  /** A half on Sunday 16 May 2027: 20 weeks from Monday 28 December. */
  const written = (weeks: number[]) => {
    const program = programOf(8000, 20, { distance_m: 21_097, on: "2027-05-16" });
    return planOf({
      ...program,
      custom: weeks.map((week) => ({ week, sessions: [program.sessions[0]] })),
    });
  };
  const one =
    "1 week you wrote by hand no longer fits in the plan and will not be saved.";

  beforeEach(() => {
    // Wednesday 30 December.
    jest.setSystemTime(new Date(2026, 11, 30, 9));
  });

  test("a later first day: said before saving, and not once it fits again", async () => {
    const saved = await opened(written([2, 5]));
    await times(2, "wizard-next");
    expect(screen.queryByTestId("plan-weeks-lost")).toBeNull();
    await press("wizard-start-2027-01-04");
    expect(screen.getByTestId("plan-weeks-lost")).toHaveTextContent(one);
    await press("wizard-start-2026-12-30");
    expect(screen.queryByTestId("plan-weeks-lost")).toBeNull();
    await press("wizard-start-2027-01-04");
    await press("wizard-next");
    expect(saved().weeks).toBe(19);
    expect(saved().custom.map((week) => week.week)).toEqual([4]);
  });

  test("gone back and on again, it is still said", async () => {
    const saved = await opened(written([2, 5]));
    await times(2, "wizard-next");
    await press("wizard-start-2027-01-04");
    await press("wizard-back");
    await press("wizard-next");
    expect(screen.getByTestId("plan-weeks-lost")).toHaveTextContent(one);
    await press("wizard-next");
    expect(saved().custom.map((week) => week.week)).toEqual([4]);
  });

  test("a first day two weeks later: two of them", async () => {
    // Friday 8 January: Monday 11.
    jest.setSystemTime(new Date(2027, 0, 8, 9));
    const saved = await opened(written([2, 3, 6]));
    await times(2, "wizard-next");
    await press("wizard-start-2027-01-11");
    expect(screen.getByTestId("plan-weeks-lost")).toHaveTextContent(
      "2 weeks you wrote by hand no longer fit in the plan and will not be saved.",
    );
    await press("wizard-next");
    expect(saved().weeks).toBe(18);
    expect(saved().custom.map((week) => week.week)).toEqual([4]);
  });

  test("a longer long run: one's own plan keeps its weeks, and those by hand", async () => {
    const plan = planOf({
      ...programOf(8000, 14, { distance_m: 21_097 }),
      custom: [2, 12].map((week) => ({ week, sessions: [] })),
    });
    const saved = await opened(plan);
    await press("wizard-tab-2");
    await times(8, "run-more");
    await times(2, "wizard-next");
    expect(screen.queryByTestId("plan-weeks-lost")).toBeNull();
    await press("wizard-next");
    expect(saved().weeks).toBe(14);
    expect(saved().custom.map((week) => week.week)).toEqual([2, 12]);
  });
});
