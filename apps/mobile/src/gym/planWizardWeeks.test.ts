import type {
  GymPlanAdaptDay,
  GymPlanItem,
  GymPlanSession,
  GymProgram,
} from "@shaperoute/shared-types";

import { planWeightStep } from "./planUnits";
import {
  exampleItems,
  hasGym,
  minutesOf,
  nextMonday,
  weekCaption,
  weekHeight,
  withAdaptOf,
  withoutRunnerIfNoRuns,
} from "./planWizardWeeks";

// The pure logic of «New plan» (TASK-575 D2): the captions and bars of
// the weeks, a workout's minutes, the first Monday, and what the guide
// keeps of a plan's answers and runner.

const BENCH: GymPlanItem = {
  exercise: "bench_press",
  kind: "load",
  sets: 4,
  reps: 10,
  load_kg: 40,
};
const PUSH_UP: GymPlanItem = {
  exercise: "push_up",
  kind: "bodyweight",
  sets: 3,
  reps: 12,
};
const PLANK: GymPlanItem = {
  exercise: "plank",
  kind: "timed",
  sets: 3,
  duration_s: 30,
};

const GYM_DAY: GymPlanSession = { day: 1, name: "A", items: [BENCH] };
const BODY_DAY: GymPlanSession = { day: 3, name: "B", items: [PUSH_UP, PLANK] };
const RUN_DAY = {
  day: 5,
  name: "Run",
  items: [],
  run: { kind: "easy", distance_m: 5000 },
} as unknown as GymPlanSession;

function program(fields: Partial<GymProgram>): GymProgram {
  return {
    starts_on: "2026-12-07",
    weeks: 4,
    mode: "load",
    step_kg: 2.5,
    sessions: [GYM_DAY],
    custom: [],
    ...fields,
  };
}

function adaptDay(day: number): GymPlanAdaptDay {
  return { day, steps: 0, hard: 0, last: "ok" } as unknown as GymPlanAdaptDay;
}

describe("hasGym", () => {
  it("is true with a day at the gym, false with only bodyweight and runs", () => {
    expect(hasGym(program({}))).toBe(true);
    expect(hasGym(program({ sessions: [BODY_DAY, RUN_DAY] }))).toBe(false);
  });
});

describe("exampleItems", () => {
  it("takes the first exercise of reps without a load and the first held one", () => {
    expect(exampleItems(program({ sessions: [GYM_DAY, BODY_DAY] }))).toEqual({
      reps: PUSH_UP,
      held: PLANK,
    });
  });

  it("has none when the plan has neither", () => {
    expect(exampleItems(program({}))).toEqual({ reps: undefined, held: undefined });
  });
});

describe("weekCaption", () => {
  it("adds the step to the load each week, the last one lighter", () => {
    const plan = program({ mode: "load", weeks: 4, step_kg: 2.5 });
    expect(weekCaption(plan, 1)).toBe("Base");
    expect(weekCaption(plan, 2)).toBe(planWeightStep(2.5));
    expect(weekCaption(plan, 3)).toBe(planWeightStep(5));
    expect(weekCaption(plan, 4)).toBe("Lighter");
  });

  it("keeps the last week heavy when the cycle is short", () => {
    expect(weekCaption(program({ mode: "load", weeks: 2 }), 2)).toBe(
      planWeightStep(2.5),
    );
  });

  it("climbs reps at the gym, then the load, in turns of three", () => {
    const plan = program({ mode: "reps", weeks: 6, step_kg: 2.5 });
    expect(weekCaption(plan, 1)).toBe("Base");
    expect(weekCaption(plan, 2)).toBe("+1 rep");
    expect(weekCaption(plan, 3)).toBe("+2 reps");
    expect(weekCaption(plan, 4)).toBe(planWeightStep(2.5));
  });

  it("shows the example's reps and seconds without the gym, the last week lighter", () => {
    const plan = program({ mode: "reps", weeks: 4, sessions: [BODY_DAY] });
    expect(weekCaption(plan, 1)).toMatch(/^\d+ · \d+ s$/);
    expect(weekCaption(plan, 4)).toBe("Lighter");
  });

  it("names the weeks of a plan in turns by letter", () => {
    const plan = program({ mode: "alternate", weeks: 2 });
    expect(weekCaption(plan, 1)).toBe("A");
    expect(weekCaption(plan, 2)).toBe("B");
  });

  it("says a week written by hand is, unless the weeks take turns", () => {
    const custom = [{ week: 2, sessions: [GYM_DAY] }];
    expect(weekCaption(program({ mode: "load", custom }), 2)).toBe("By hand");
    expect(weekCaption(program({ mode: "alternate", weeks: 2, custom }), 2)).toBe("B");
  });

  it("says every week for a plan that repeats", () => {
    expect(weekCaption(program({ mode: "same", weeks: 1 }), 1)).toBe("Every week");
  });
});

describe("weekHeight", () => {
  it("grows with the load to the full bar, the lighter week low", () => {
    const plan = program({ mode: "load", weeks: 4 });
    expect(weekHeight(plan, 1)).toBe(0.5);
    expect(weekHeight(plan, 3)).toBe(1);
    expect(weekHeight(plan, 4)).toBe(0.35);
  });

  it("climbs in steps of three with reps at the gym", () => {
    const plan = program({ mode: "reps", weeks: 6 });
    expect(weekHeight(plan, 1)).toBeCloseTo(0.5);
    expect(weekHeight(plan, 2)).toBeCloseTo(0.67);
    expect(weekHeight(plan, 4)).toBeCloseTo(0.55);
  });

  it("is three quarters for weeks that take turns or repeat", () => {
    expect(weekHeight(program({ mode: "alternate", weeks: 2 }), 1)).toBe(0.75);
    expect(weekHeight(program({ mode: "same", weeks: 1 }), 1)).toBe(0.75);
  });
});

describe("minutesOf", () => {
  it("counts each set with its rest, to five minutes", () => {
    // 4 sets × (40 + 90) s = 520 s ≈ 8.7 min → 10.
    expect(minutesOf(GYM_DAY, 90)).toBe(10);
  });

  it("is never under five minutes", () => {
    expect(minutesOf({ day: 1, name: "A", items: [] }, 60)).toBe(5);
  });
});

describe("nextMonday", () => {
  it("is the day itself on a Monday", () => {
    expect(nextMonday(new Date(2026, 11, 7))).toEqual(new Date(2026, 11, 7));
  });

  it("is the coming Monday on any other day", () => {
    expect(nextMonday(new Date(2026, 11, 5))).toEqual(new Date(2026, 11, 7));
    expect(nextMonday(new Date(2026, 11, 6))).toEqual(new Date(2026, 11, 7));
    expect(nextMonday(new Date(2026, 11, 8))).toEqual(new Date(2026, 11, 14));
  });
});

describe("withAdaptOf", () => {
  it("keeps the earlier answers only for the days the plan still has", () => {
    const was = program({ adapt: { off: false, days: [adaptDay(1), adaptDay(4)] } });
    expect(withAdaptOf(program({}), was).adapt).toEqual({
      off: false,
      days: [adaptDay(1)],
    });
  });

  it("leaves a plan without answers as it is", () => {
    const plan = program({});
    expect(withAdaptOf(plan, null)).toBe(plan);
  });
});

describe("withoutRunnerIfNoRuns", () => {
  const runner = { pace_10k_s: 3600, long_m: 8000 };

  it("drops the runner when no run day is left", () => {
    expect(withoutRunnerIfNoRuns(program({ runner }))).not.toHaveProperty("runner");
  });

  it("keeps it while a run day is there", () => {
    const plan = program({ runner, sessions: [GYM_DAY, RUN_DAY] });
    expect(withoutRunnerIfNoRuns(plan)).toBe(plan);
  });
});
